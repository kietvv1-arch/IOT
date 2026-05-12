class EspDirectService {
  constructor({ stateService, logger }) {
    this.stateService = stateService;
    this.logger = logger;
    this.baseUrl = this.normalizeBaseUrl(process.env.ESP32_BASE_URL || process.env.ESP32_URL);
    this.pollIntervalMs = Number(process.env.ESP32_POLL_INTERVAL_MS || 1000);
    this.requestTimeoutMs = Number(process.env.ESP32_REQUEST_TIMEOUT_MS || 2500);
    this.pollTimer = null;
  }

  normalizeBaseUrl(rawUrl) {
    if (!rawUrl) {
      return null;
    }

    const trimmed = rawUrl.trim().replace(/\/+$/, "");
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }

    return `http://${trimmed}`;
  }

  start() {
    if (!this.baseUrl) {
      this.logger.warn("ESP32 direct connection disabled. Set ESP32_BASE_URL in server/.env");
      return;
    }

    this.logger.info("ESP32 direct connection enabled", { baseUrl: this.baseUrl });
    this.pollState();
    this.pollTimer = setInterval(() => this.pollState(), this.pollIntervalMs);
  }

  async pollState() {
    try {
      const payload = await this.requestJson("/api/state");
      this.applyDeviceState(payload);
      this.stateService.updateConnection("esp32", {
        connected: true,
        baseUrl: this.baseUrl,
        lastConnectedAt: new Date().toISOString()
      });
    } catch (error) {
      this.stateService.updateConnection("esp32", {
        connected: false,
        baseUrl: this.baseUrl,
        lastDisconnectedAt: new Date().toISOString()
      });
      this.stateService.updateConnection("device", {
        online: false,
        wifiConnected: false
      });
      this.logger.warn("ESP32 direct poll failed", { error: error.message });
    }
  }

  async publishCommand(command, source = "api") {
    if (!this.baseUrl) {
      const error = new Error("ESP32_BASE_URL is not configured");
      error.statusCode = 503;
      throw error;
    }

    await this.requestJson("/api/control", {
      method: "POST",
      body: JSON.stringify({
        command,
        source,
        at: new Date().toISOString()
      })
    });

    await this.pollState();
  }

  async requestJson(path, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: options.method || "GET",
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {})
        },
        body: options.body,
        signal: controller.signal
      });

      const text = await response.text();
      const payload = text ? JSON.parse(text) : {};

      if (!response.ok) {
        const error = new Error(payload.message || `ESP32 request failed with ${response.status}`);
        error.statusCode = response.status;
        throw error;
      }

      return payload;
    } finally {
      clearTimeout(timeout);
    }
  }

  applyDeviceState(payload) {
    if (payload.sensors) {
      this.stateService.updateRain(payload.sensors);
      this.stateService.updateLight(payload.sensors);
      this.stateService.updateWind(payload.sensors);
    }

    if (payload.mode) {
      this.stateService.updateMode({ mode: payload.mode });
    }

    this.stateService.updateTarp({
      ...(payload.tarp || {}),
      ...(payload.motor ? { motorState: payload.motor.state } : {}),
      ...(payload.connections?.device || {}),
      online: true
    });
  }
}

module.exports = EspDirectService;
