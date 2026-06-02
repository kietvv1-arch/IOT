const EventEmitter = require("events");
const { HISTORY_LIMIT, MODES, TARP_STATES } = require("../config/constants");

class StateService extends EventEmitter {
  constructor() {
    super();
    this.state = {
      mode: MODES.AUTO,
      tarp: {
        state: TARP_STATES.UNKNOWN,
        limitOpen: false,
        limitClose: false,
        updatedAt: null
      },
      motor: {
        state: "STOPPED",
        running: false,
        direction: "STOPPED",
        lastChangedAt: null
      },
      sensors: {
        rainDetected: false,
        rainRaw: 0,
        lightRaw: 0,
        lightPercent: 0,
        isNight: false,
        windRaw: 0,
        windVoltage: 0,
        windSpeed: 0,
        updatedAt: null
      },
      connections: {
        esp32: {
          connected: false,
          brokerUrl: null,
          commandTopic: null,
          stateTopic: null,
          lastConnectedAt: null,
          lastDisconnectedAt: null
        },
        device: {
          online: false,
          wifiConnected: false,
          rssi: null,
          lastSeenAt: null
        }
      },
      settings: {
        thresholds: {
          lightDayPercent: 62,
          lightNightPercent: 35,
          windStrongKmh: 18
        },
        updatedAt: null,
        updatedBy: null
      },
      lastCommand: null,
      history: []
    };
  }

  cloneState() {
    return JSON.parse(JSON.stringify(this.state));
  }

  getState() {
    return this.cloneState();
  }

  getHistory(limit) {
    if (!limit || Number.isNaN(Number(limit))) {
      return [...this.state.history];
    }

    const count = Math.max(1, Number(limit));
    return this.state.history.slice(-count);
  }

  updateSettings(settings, source = "system") {
    const thresholds = {
      ...this.state.settings.thresholds,
      ...(settings?.thresholds || settings || {})
    };

    const lightDayPercent = this.extractBoundedNumber(thresholds.lightDayPercent, 0, 100, this.state.settings.thresholds.lightDayPercent);
    const lightNightPercent = this.extractBoundedNumber(thresholds.lightNightPercent, 0, 100, this.state.settings.thresholds.lightNightPercent);
    const windStrongKmh = this.extractBoundedNumber(thresholds.windStrongKmh, 0, 120, this.state.settings.thresholds.windStrongKmh);

    if (lightNightPercent >= lightDayPercent) {
      const error = new Error("Night light threshold must be lower than day light threshold");
      error.statusCode = 400;
      throw error;
    }

    this.state.settings = {
      thresholds: {
        lightDayPercent,
        lightNightPercent,
        windStrongKmh
      },
      updatedAt: new Date().toISOString(),
      updatedBy: source
    };

    this.emitUpdate("settings");
    return this.cloneState().settings;
  }

  updateConnection(path, partial) {
    this.state.connections[path] = {
      ...this.state.connections[path],
      ...partial
    };
    this.emitUpdate("connection");
  }

  registerCommand(command, source, status = "QUEUED") {
    this.state.lastCommand = {
      command,
      source,
      status,
      at: new Date().toISOString()
    };
    this.emitUpdate("command");
  }

  markCommandStatus(status) {
    if (!this.state.lastCommand) {
      return;
    }

    this.state.lastCommand = {
      ...this.state.lastCommand,
      status,
      at: new Date().toISOString()
    };
    this.emitUpdate("command");
  }

  updateRain(payload) {
    const detected = this.extractBoolean(payload.detected, payload.value, payload.rainDetected);
    const raw = this.extractNumber(payload.raw, payload.value, detected ? 1 : 0);

    this.state.sensors = {
      ...this.state.sensors,
      rainDetected: detected,
      rainRaw: raw,
      updatedAt: new Date().toISOString()
    };

    this.captureHistory();
    this.emitUpdate("sensor");
  }

  updateLight(payload) {
    this.state.sensors = {
      ...this.state.sensors,
      lightRaw: this.extractNumber(payload.raw, this.state.sensors.lightRaw),
      lightPercent: this.extractNumber(payload.percent, payload.lightPercent, this.state.sensors.lightPercent),
      isNight: this.extractBoolean(payload.isNight, this.state.sensors.isNight),
      updatedAt: new Date().toISOString()
    };

    this.captureHistory();
    this.emitUpdate("sensor");
  }

  updateWind(payload) {
    this.state.sensors = {
      ...this.state.sensors,
      windRaw: this.extractNumber(payload.raw, this.state.sensors.windRaw),
      windVoltage: this.extractNumber(payload.voltage, this.state.sensors.windVoltage),
      windSpeed: this.extractNumber(payload.speed, payload.windSpeed, this.state.sensors.windSpeed),
      updatedAt: new Date().toISOString()
    };

    this.captureHistory();
    this.emitUpdate("sensor");
  }

  updateMode(payload) {
    const incomingMode = typeof payload.mode === "string" ? payload.mode.toUpperCase() : String(payload).toUpperCase();
    this.state.mode = incomingMode === MODES.MANUAL ? MODES.MANUAL : MODES.AUTO;
    this.emitUpdate("mode");
  }

  updateTarp(payload) {
    const tarpState = this.normalizeTarpState(payload.tarpState || payload.state || payload.tarp || this.state.tarp.state);
    const motorState = this.normalizeMotorState(payload.motorState || payload.motor || this.state.motor.state);

    this.state.tarp = {
      state: tarpState,
      limitOpen: this.extractBoolean(payload.limitOpen, this.state.tarp.limitOpen),
      limitClose: this.extractBoolean(payload.limitClose, this.state.tarp.limitClose),
      updatedAt: new Date().toISOString()
    };

    this.state.motor = {
      state: motorState,
      running: motorState === "OPENING" || motorState === "CLOSING",
      direction: motorState,
      lastChangedAt: new Date().toISOString()
    };

    this.state.connections.device = {
      ...this.state.connections.device,
      online: this.extractBoolean(payload.online, true),
      wifiConnected: this.extractBoolean(payload.wifiConnected, this.state.connections.device.wifiConnected),
      rssi: this.extractNumber(payload.rssi, this.state.connections.device.rssi),
      lastSeenAt: new Date().toISOString()
    };

    this.emitUpdate("tarp");
  }

  captureHistory() {
    this.state.history.push({
      timestamp: new Date().toISOString(),
      rainDetected: this.state.sensors.rainDetected,
      lightPercent: this.state.sensors.lightPercent,
      windSpeed: this.state.sensors.windSpeed
    });

    if (this.state.history.length > HISTORY_LIMIT) {
      this.state.history.splice(0, this.state.history.length - HISTORY_LIMIT);
    }
  }

  emitUpdate(reason) {
    this.emit("stateChanged", {
      reason,
      snapshot: this.getState()
    });
  }

  extractBoolean(...values) {
    for (const value of values) {
      if (typeof value === "boolean") {
        return value;
      }

      if (typeof value === "number") {
        return value > 0;
      }

      if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (["true", "1", "wet", "rain", "yes", "online"].includes(normalized)) {
          return true;
        }

        if (["false", "0", "dry", "clear", "no", "offline"].includes(normalized)) {
          return false;
        }
      }
    }

    return false;
  }

  extractNumber(...values) {
    for (const value of values) {
      const parsed = Number(value);
      if (!Number.isNaN(parsed)) {
        return parsed;
      }
    }

    return 0;
  }

  extractBoundedNumber(value, min, max, fallback) {
    const parsed = Number(value);
    if (Number.isNaN(parsed)) {
      return fallback;
    }

    return Math.min(max, Math.max(min, parsed));
  }

  normalizeTarpState(value) {
    const normalized = String(value || "").trim().toUpperCase();
    if (normalized === "CLOSED") {
      return TARP_STATES.CLOSED;
    }
    if (normalized === "CLOSE") {
      return TARP_STATES.CLOSED;
    }
    if (normalized === "STOPPED") {
      return TARP_STATES.STOPPED;
    }
    if (normalized === "STOP") {
      return TARP_STATES.STOPPED;
    }
    return normalized || TARP_STATES.UNKNOWN;
  }

  normalizeMotorState(value) {
    const normalized = String(value || "").trim().toUpperCase();
    if (normalized === "STOPPED") {
      return "STOPPED";
    }
    if (normalized === "STOP") {
      return "STOPPED";
    }
    return normalized || "STOPPED";
  }
}

module.exports = StateService;
