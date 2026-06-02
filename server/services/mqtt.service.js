const mqtt = require("mqtt");

class MqttService {
  constructor({ stateService, logger }) {
    this.stateService = stateService;
    this.logger = logger;
    this.brokerUrl = process.env.MQTT_BROKER_URL || "mqtts://57eadc1e93784fcc8ae741e9e0119ce7.s1.eu.hivemq.cloud:8883";
    this.clientId = process.env.MQTT_CLIENT_ID || `smart-tarp-server-${process.pid}`;
    this.username = process.env.MQTT_USERNAME || undefined;
    this.password = process.env.MQTT_PASSWORD || undefined;
    this.topics = {
      rain: process.env.MQTT_TOPIC_RAIN || "smart_tarp/sensor/rain",
      light: process.env.MQTT_TOPIC_LIGHT || "smart_tarp/sensor/light",
      wind: process.env.MQTT_TOPIC_WIND || "smart_tarp/sensor/wind",
      mode: process.env.MQTT_TOPIC_MODE || "smart_tarp/status/mode",
      tarp: process.env.MQTT_TOPIC_TARP || "smart_tarp/status/tarp",
      command: process.env.MQTT_TOPIC_COMMAND || "smart_tarp/control/cmd"
    };
    this.offlineTimeoutMs = Number(process.env.MQTT_OFFLINE_TIMEOUT_MS || 8000);
    this.maxQueuedCommands = Number(process.env.MQTT_MAX_QUEUED_COMMANDS || 20);
    this.client = null;
    this.deviceOfflineTimer = null;
    this.pendingCommands = [];
  }

  start() {
    this.client = mqtt.connect(this.brokerUrl, {
      clientId: this.clientId,
      username: this.username,
      password: this.password,
      clean: true,
      reconnectPeriod: 3000,
      connectTimeout: 10000
    });

    this.client.on("connect", () => {
      const subscribedTopics = [
        this.topics.rain,
        this.topics.light,
        this.topics.wind,
        this.topics.mode,
        this.topics.tarp
      ];

      this.logger.info("MQTT broker connected", { brokerUrl: this.brokerUrl });
      this.stateService.updateConnection("esp32", {
        connected: true,
        brokerUrl: this.brokerUrl,
        commandTopic: this.topics.command,
        stateTopic: subscribedTopics.join(", "),
        lastConnectedAt: new Date().toISOString()
      });

      this.client.subscribe(subscribedTopics, { qos: 1 }, (error) => {
        if (error) {
          this.logger.error("MQTT subscribe failed", { error: error.message });
          return;
        }

        this.logger.info("MQTT subscribed", { topics: subscribedTopics });
      });

      this.flushPendingCommands();
    });

    this.client.on("reconnect", () => {
      this.logger.info("MQTT broker reconnecting", { brokerUrl: this.brokerUrl });
    });

    this.client.on("close", () => {
      this.stateService.updateConnection("esp32", {
        connected: false,
        brokerUrl: this.brokerUrl,
        commandTopic: this.topics.command,
        stateTopic: Object.values(this.topics).filter((topic) => topic !== this.topics.command).join(", "),
        lastDisconnectedAt: new Date().toISOString()
      });
    });

    this.client.on("error", (error) => {
      this.logger.error("MQTT broker error", { error: error.message });
    });

    this.client.on("message", (topic, buffer) => {
      this.handleMessage(topic, buffer.toString());
    });
  }

  async publishCommand(command, source = "api") {
    const payload = JSON.stringify({
      command,
      source,
      at: new Date().toISOString()
    });

    if (!this.client || !this.client.connected) {
      this.queueCommand({ command, payload, source });
      return { queued: true };
    }

    try {
      await this.publishRaw(payload);
      return { queued: false };
    } catch (error) {
      this.logger.warn("MQTT command publish failed, queued for retry", {
        command,
        source,
        error: error.message
      });
      this.queueCommand({ command, payload, source });
      return { queued: true };
    }
  }

  async publishSettings(settings, source = "api") {
    const payload = JSON.stringify({
      type: "CONFIG",
      thresholds: settings.thresholds,
      source,
      at: new Date().toISOString()
    });

    if (!this.client || !this.client.connected) {
      this.queueCommand({ command: "CONFIG", payload, source });
      return { queued: true };
    }

    try {
      await this.publishRaw(payload);
      return { queued: false };
    } catch (error) {
      this.logger.warn("MQTT settings publish failed, queued for retry", {
        source,
        error: error.message
      });
      this.queueCommand({ command: "CONFIG", payload, source });
      return { queued: true };
    }
  }

  async publishRaw(payload) {
    await new Promise((resolve, reject) => {
      this.client.publish(this.topics.command, payload, { qos: 1, retain: false }, (error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }

  queueCommand(entry) {
    if (this.pendingCommands.length >= this.maxQueuedCommands) {
      this.pendingCommands.shift();
    }

    this.pendingCommands.push({
      ...entry,
      queuedAt: new Date().toISOString()
    });

    this.logger.warn("MQTT command queued until broker reconnects", {
      command: entry.command,
      source: entry.source,
      queuedCount: this.pendingCommands.length
    });
  }

  async flushPendingCommands() {
    if (!this.client || !this.client.connected || this.pendingCommands.length === 0) {
      return;
    }

    const pending = [...this.pendingCommands];
    this.pendingCommands = [];

    for (const entry of pending) {
      try {
        await this.publishRaw(entry.payload);
        this.logger.info("Queued MQTT command sent", {
          command: entry.command,
          source: entry.source,
          queuedAt: entry.queuedAt
        });
      } catch (error) {
        this.logger.warn("Queued MQTT command still cannot be sent", {
          command: entry.command,
          source: entry.source,
          error: error.message
        });
        this.queueCommand(entry);
        break;
      }
    }
  }

  handleMessage(topic, payloadText) {
    let payload;
    try {
      payload = JSON.parse(payloadText);
    } catch (error) {
      this.logger.warn("Invalid MQTT JSON payload", {
        topic,
        payload: payloadText,
        error: error.message
      });
      return;
    }

    this.bumpDeviceHeartbeat();

    if (topic === this.topics.rain) {
      this.stateService.updateRain(payload);
      return;
    }

    if (topic === this.topics.light) {
      this.stateService.updateLight(payload);
      return;
    }

    if (topic === this.topics.wind) {
      this.stateService.updateWind(payload);
      return;
    }

    if (topic === this.topics.mode) {
      this.stateService.updateMode(payload);
      return;
    }

    if (topic === this.topics.tarp) {
      this.applyTarpStatus(payload);
    }
  }

  applyTarpStatus(payload) {
    const online = this.stateService.extractBoolean(payload.online, true);
    this.stateService.updateTarp({
      ...payload,
      online,
      wifiConnected: this.stateService.extractBoolean(payload.wifiConnected, online)
    });

    if (!online) {
      this.stateService.updateConnection("device", {
        online: false,
        wifiConnected: false
      });
      this.clearDeviceOfflineTimer();
    }
  }

  bumpDeviceHeartbeat() {
    this.stateService.updateConnection("device", {
      online: true,
      wifiConnected: true,
      lastSeenAt: new Date().toISOString()
    });

    this.clearDeviceOfflineTimer();
    this.deviceOfflineTimer = setTimeout(() => {
      this.stateService.updateConnection("device", {
        online: false,
        wifiConnected: false
      });
    }, this.offlineTimeoutMs);
  }

  clearDeviceOfflineTimer() {
    if (this.deviceOfflineTimer) {
      clearTimeout(this.deviceOfflineTimer);
      this.deviceOfflineTimer = null;
    }
  }
}

module.exports = MqttService;
