  #include <WiFi.h>
  #include <WiFiClientSecure.h>
  #include <PubSubClient.h>

  namespace AppConfig {
    constexpr char WIFI_SSID[] = "WK";
    constexpr char WIFI_PASSWORD[] = "WKiet@08092004";

    constexpr char MQTT_HOST[] = "57eadc1e93784fcc8ae741e9e0119ce7.s1.eu.hivemq.cloud";
    constexpr uint16_t MQTT_PORT = 8883;
    constexpr char MQTT_USER[] = "admin";
    constexpr char MQTT_PASSWORD[] = "Admin123";

    constexpr char TOPIC_RAIN[] = "smart_tarp/sensor/rain";
    constexpr char TOPIC_LIGHT[] = "smart_tarp/sensor/light";
    constexpr char TOPIC_WIND[] = "smart_tarp/sensor/wind";
    constexpr char TOPIC_MODE[] = "smart_tarp/status/mode";
    constexpr char TOPIC_TARP[] = "smart_tarp/status/tarp";
    constexpr char TOPIC_COMMAND[] = "smart_tarp/control/cmd";

    constexpr uint8_t PIN_RAIN = 33;
    constexpr uint8_t PIN_LDR = 34;
    constexpr uint8_t PIN_WIND = 35;
    constexpr uint8_t PIN_LIMIT_OPEN = 18;
    constexpr uint8_t PIN_LIMIT_CLOSE = 19;
    constexpr uint8_t PIN_BUTTON_OPEN = 21;
    constexpr uint8_t PIN_BUTTON_CLOSE = 22;
    constexpr uint8_t PIN_BUTTON_AUTO = 23;
    constexpr uint8_t PIN_MOTOR_IN1 = 26;
    constexpr uint8_t PIN_MOTOR_IN2 = 27;
    constexpr uint8_t PIN_MOTOR_EN = 25;

    constexpr bool RAIN_ACTIVE_LOW = true;
    constexpr bool LIMIT_ACTIVE_LOW = false; // NC limit switch with INPUT_PULLUP is active when the contact opens.
    constexpr bool LDR_ACTIVE_LOW = true; // true: bright light gives lower ADC value.

    constexpr uint32_t SENSOR_SAMPLE_INTERVAL_MS = 200;
    constexpr uint32_t BUTTON_SCAN_INTERVAL_MS = 20;
    constexpr uint32_t CONTROL_INTERVAL_MS = 50;
    constexpr uint32_t MQTT_LOOP_INTERVAL_MS = 30;
    constexpr uint32_t WIFI_RECONNECT_INTERVAL_MS = 10000;
    constexpr uint32_t MQTT_RECONNECT_INTERVAL_MS = 5000;
    constexpr uint32_t SENSOR_PUBLISH_INTERVAL_MS = 2000;
    constexpr uint32_t STATUS_PUBLISH_INTERVAL_MS = 1500;
    constexpr uint32_t AUTO_DECISION_INTERVAL_MS = 600;
    constexpr uint32_t BUTTON_DEBOUNCE_MS = 50;
    constexpr uint32_t MOTOR_TIMEOUT_MS = 15000;
    constexpr uint32_t MOTOR_DIRECTION_GUARD_MS = 700;

    constexpr float LIGHT_FILTER_ALPHA = 0.18f;
    constexpr float WIND_FILTER_ALPHA = 0.20f;
    constexpr float LIGHT_DAY_THRESHOLD_PERCENT = 62.0f;
    constexpr float LIGHT_NIGHT_THRESHOLD_PERCENT = 35.0f;
    constexpr float WIND_STRONG_THRESHOLD_KMH = 18.0f;
    constexpr float WIND_VOLTAGE_DEADZONE = 0.18f;
    constexpr float WIND_SPEED_SCALE = 23.0f;
  }

  enum SystemMode : uint8_t {
    MODE_AUTO = 0,
    MODE_MANUAL = 1
  };

  enum TarpState : uint8_t {
    TARP_UNKNOWN = 0,
    TARP_OPEN = 1,
    TARP_CLOSED = 2,
    TARP_OPENING = 3,
    TARP_CLOSING = 4,
    TARP_STOPPED = 5
  };

  enum MotorState : uint8_t {
    MOTOR_STOPPED = 0,
    MOTOR_OPENING = 1,
    MOTOR_CLOSING = 2
  };

  enum CommandType : uint8_t {
    CMD_NONE = 0,
    CMD_OPEN = 1,
    CMD_CLOSE = 2,
    CMD_STOP = 3,
    CMD_AUTO_ON = 4,
    CMD_AUTO_OFF = 5
  };

  struct SensorSnapshot {
    bool rainDetected;
    uint16_t rainRaw;
    uint16_t lightRaw;
    float lightPercent;
    bool isNight;
    uint16_t windRaw;
    float windVoltage;
    float windSpeed;
    unsigned long updatedAtMs;
  };

  struct RuntimeSnapshot {
    SystemMode mode;
    TarpState tarpState;
    MotorState motorState;
    bool limitOpen;
    bool limitClose;
    bool wifiConnected;
    bool mqttConnected;
    int32_t wifiRssi;
    bool sensorDirty;
    bool statusDirty;
    unsigned long lastMotorChangeMs;
    unsigned long motorStartMs;
    unsigned long lastAutoEvalMs;
    unsigned long lastSensorPublishMs;
    unsigned long lastStatusPublishMs;
    unsigned long lastWiFiAttemptMs;
    unsigned long lastMqttAttemptMs;
    unsigned long lastCommandMs;
  };

  struct AutoThresholds {
    float lightDayPercent;
    float lightNightPercent;
    float windStrongKmh;
  };

  struct CommandMessage {
    CommandType type;
    char source[16];
    unsigned long queuedAtMs;
  };

  struct ButtonTracker {
    uint8_t pin;
    bool stableState;
    bool lastReading;
    unsigned long lastDebounceMs;
    CommandType pressCommand;
    bool isAutoToggle;
  };

  WiFiClientSecure wifiClient;
  PubSubClient mqttClient(wifiClient);
  SemaphoreHandle_t stateMutex = nullptr;
  QueueHandle_t commandQueue = nullptr;

  SensorSnapshot sensorState = {};
  RuntimeSnapshot runtimeState = {};
  ButtonTracker buttons[] = {
    {AppConfig::PIN_BUTTON_OPEN, HIGH, HIGH, 0, CMD_OPEN, false},
    {AppConfig::PIN_BUTTON_CLOSE, HIGH, HIGH, 0, CMD_CLOSE, false},
    {AppConfig::PIN_BUTTON_AUTO, HIGH, HIGH, 0, CMD_NONE, true}
  };

  float filteredLightRaw = 0.0f;
  float filteredWindRaw = 0.0f;
  AutoThresholds autoThresholds = {
    AppConfig::LIGHT_DAY_THRESHOLD_PERCENT,
    AppConfig::LIGHT_NIGHT_THRESHOLD_PERCENT,
    AppConfig::WIND_STRONG_THRESHOLD_KMH
  };
  char mqttClientId[48] = {0};

  const char* modeToString(SystemMode mode) {
    return mode == MODE_MANUAL ? "MANUAL" : "AUTO";
  }

  const char* tarpStateToString(TarpState state) {
    switch (state) {
      case TARP_OPEN:
        return "OPEN";
      case TARP_CLOSED:
        return "CLOSED";
      case TARP_OPENING:
        return "OPENING";
      case TARP_CLOSING:
        return "CLOSING";
      case TARP_STOPPED:
        return "STOPPED";
      default:
        return "UNKNOWN";
    }
  }

  const char* motorStateToString(MotorState state) {
    switch (state) {
      case MOTOR_OPENING:
        return "OPENING";
      case MOTOR_CLOSING:
        return "CLOSING";
      default:
        return "STOPPED";
    }
  }

  float applyFilter(float currentValue, float inputValue, float alpha) {
    return currentValue + alpha * (inputValue - currentValue);
  }

  float computeLightPercent(uint16_t rawValue) {
    float percent = AppConfig::LDR_ACTIVE_LOW
      ? 100.0f - ((static_cast<float>(rawValue) / 4095.0f) * 100.0f)
      : (static_cast<float>(rawValue) / 4095.0f) * 100.0f;
    if (percent < 0.0f) {
      return 0.0f;
    }
    if (percent > 100.0f) {
      return 100.0f;
    }
    return percent;
  }

  float computeWindSpeed(float voltage) {
    if (voltage <= AppConfig::WIND_VOLTAGE_DEADZONE) {
      return 0.0f;
    }

    const float speed = (voltage - AppConfig::WIND_VOLTAGE_DEADZONE) * AppConfig::WIND_SPEED_SCALE;
    return speed < 0.0f ? 0.0f : speed;
  }

  bool readRainPin() {
    const bool active = digitalRead(AppConfig::PIN_RAIN) == (AppConfig::RAIN_ACTIVE_LOW ? LOW : HIGH);
    return active;
  }

  bool readLimitPin(uint8_t pin) {
    return digitalRead(pin) == (AppConfig::LIMIT_ACTIVE_LOW ? LOW : HIGH);
  }

  void setMotorOutputs(MotorState direction) {
    switch (direction) {
      case MOTOR_OPENING:
        digitalWrite(AppConfig::PIN_MOTOR_IN1, HIGH);
        digitalWrite(AppConfig::PIN_MOTOR_IN2, LOW);
        digitalWrite(AppConfig::PIN_MOTOR_EN, HIGH);
        break;
      case MOTOR_CLOSING:
        digitalWrite(AppConfig::PIN_MOTOR_IN1, LOW);
        digitalWrite(AppConfig::PIN_MOTOR_IN2, HIGH);
        digitalWrite(AppConfig::PIN_MOTOR_EN, HIGH);
        break;
      default:
        digitalWrite(AppConfig::PIN_MOTOR_IN1, LOW);
        digitalWrite(AppConfig::PIN_MOTOR_IN2, LOW);
        digitalWrite(AppConfig::PIN_MOTOR_EN, LOW);
        break;
    }
  }

  void markStatusDirty() {
    xSemaphoreTake(stateMutex, portMAX_DELAY);
    runtimeState.statusDirty = true;
    xSemaphoreGive(stateMutex);
  }

  void markSensorDirty() {
    xSemaphoreTake(stateMutex, portMAX_DELAY);
    runtimeState.sensorDirty = true;
    xSemaphoreGive(stateMutex);
  }

  SensorSnapshot copySensorState() {
    SensorSnapshot copy;
    xSemaphoreTake(stateMutex, portMAX_DELAY);
    copy = sensorState;
    xSemaphoreGive(stateMutex);
    return copy;
  }

  RuntimeSnapshot copyRuntimeState() {
    RuntimeSnapshot copy;
    xSemaphoreTake(stateMutex, portMAX_DELAY);
    copy = runtimeState;
    xSemaphoreGive(stateMutex);
    return copy;
  }

  AutoThresholds copyAutoThresholds() {
    AutoThresholds copy;
    xSemaphoreTake(stateMutex, portMAX_DELAY);
    copy = autoThresholds;
    xSemaphoreGive(stateMutex);
    return copy;
  }

  void enqueueCommand(CommandType type, const char* source) {
    if (type == CMD_NONE) {
      return;
    }

    CommandMessage message = {};
    message.type = type;
    message.queuedAtMs = millis();
    snprintf(message.source, sizeof(message.source), "%s", source);
    xQueueSend(commandQueue, &message, 0);
  }

  bool canChangeMotorDirection(unsigned long now, const RuntimeSnapshot& state) {
    return (now - state.lastMotorChangeMs) >= AppConfig::MOTOR_DIRECTION_GUARD_MS;
  }

  void stopMotor(const char* reason) {
    setMotorOutputs(MOTOR_STOPPED);

    xSemaphoreTake(stateMutex, portMAX_DELAY);
    runtimeState.limitOpen = readLimitPin(AppConfig::PIN_LIMIT_OPEN);
    runtimeState.limitClose = readLimitPin(AppConfig::PIN_LIMIT_CLOSE);
    runtimeState.motorState = MOTOR_STOPPED;
    runtimeState.lastMotorChangeMs = millis();
    runtimeState.statusDirty = true;

    if (runtimeState.limitOpen) {
      runtimeState.tarpState = TARP_OPEN;
    } else if (runtimeState.limitClose) {
      runtimeState.tarpState = TARP_CLOSED;
    } else {
      runtimeState.tarpState = TARP_STOPPED;
    }

    xSemaphoreGive(stateMutex);
    Serial.printf("[CTRL] Motor stopped: %s\n", reason);
  }

  bool beginOpenMotion(unsigned long now) {
    RuntimeSnapshot state = copyRuntimeState();
    if (state.limitOpen) {
      stopMotor("open limit already active");
      return false;
    }

    if (!canChangeMotorDirection(now, state)) {
      return false;
    }

    setMotorOutputs(MOTOR_OPENING);
    xSemaphoreTake(stateMutex, portMAX_DELAY);
    runtimeState.motorState = MOTOR_OPENING;
    runtimeState.tarpState = TARP_OPENING;
    runtimeState.motorStartMs = now;
    runtimeState.lastMotorChangeMs = now;
    runtimeState.lastCommandMs = now;
    runtimeState.statusDirty = true;
    xSemaphoreGive(stateMutex);
    Serial.println("[CTRL] Opening tarp");
    return true;
  }

  bool beginCloseMotion(unsigned long now) {
    RuntimeSnapshot state = copyRuntimeState();
    if (state.limitClose) {
      stopMotor("close limit already active");
      return false;
    }

    if (!canChangeMotorDirection(now, state)) {
      return false;
    }

    setMotorOutputs(MOTOR_CLOSING);
    xSemaphoreTake(stateMutex, portMAX_DELAY);
    runtimeState.motorState = MOTOR_CLOSING;
    runtimeState.tarpState = TARP_CLOSING;
    runtimeState.motorStartMs = now;
    runtimeState.lastMotorChangeMs = now;
    runtimeState.lastCommandMs = now;
    runtimeState.statusDirty = true;
    xSemaphoreGive(stateMutex);
    Serial.println("[CTRL] Closing tarp");
    return true;
  }

  String extractCommandToken(String payload) {
    payload.trim();

    if (payload.startsWith("{")) {
      const int keyIndex = payload.indexOf("\"command\"");
      if (keyIndex >= 0) {
        const int colonIndex = payload.indexOf(':', keyIndex);
        const int firstQuote = payload.indexOf('"', colonIndex + 1);
        const int secondQuote = payload.indexOf('"', firstQuote + 1);
        if (firstQuote >= 0 && secondQuote > firstQuote) {
          return payload.substring(firstQuote + 1, secondQuote);
        }
      }
    }

    payload.replace("\"", "");
    payload.replace("{", "");
    payload.replace("}", "");
    payload.trim();
    return payload;
  }

  float clampFloat(float value, float minValue, float maxValue) {
    if (value < minValue) {
      return minValue;
    }
    if (value > maxValue) {
      return maxValue;
    }
    return value;
  }

  bool extractJsonFloat(const String& payload, const char* key, float& value) {
    const String lookup = String("\"") + key + "\"";
    const int keyIndex = payload.indexOf(lookup);
    if (keyIndex < 0) {
      return false;
    }

    const int colonIndex = payload.indexOf(':', keyIndex + lookup.length());
    if (colonIndex < 0) {
      return false;
    }

    int valueEnd = payload.indexOf(',', colonIndex + 1);
    const int braceEnd = payload.indexOf('}', colonIndex + 1);
    if (valueEnd < 0 || (braceEnd >= 0 && braceEnd < valueEnd)) {
      valueEnd = braceEnd;
    }
    if (valueEnd < 0) {
      valueEnd = payload.length();
    }

    String numberText = payload.substring(colonIndex + 1, valueEnd);
    numberText.trim();
    value = numberText.toFloat();
    return numberText.length() > 0;
  }

  bool payloadContainsConfig(const String& payload) {
    return payload.indexOf("\"type\":\"CONFIG\"") >= 0 || payload.indexOf("\"thresholds\"") >= 0;
  }

  bool applyConfigMessage(const String& payload) {
    AutoThresholds updated = copyAutoThresholds();
    float incomingValue = 0.0f;
    bool changed = false;

    if (extractJsonFloat(payload, "lightDayPercent", incomingValue)) {
      updated.lightDayPercent = clampFloat(incomingValue, 0.0f, 100.0f);
      changed = true;
    }
    if (extractJsonFloat(payload, "lightNightPercent", incomingValue)) {
      updated.lightNightPercent = clampFloat(incomingValue, 0.0f, 100.0f);
      changed = true;
    }
    if (extractJsonFloat(payload, "windStrongKmh", incomingValue)) {
      updated.windStrongKmh = clampFloat(incomingValue, 0.0f, 120.0f);
      changed = true;
    }

    if (!changed) {
      return false;
    }

    if (updated.lightNightPercent >= updated.lightDayPercent) {
      Serial.println("[CONFIG] Ignored thresholds: night light must be lower than day light");
      return false;
    }

    xSemaphoreTake(stateMutex, portMAX_DELAY);
    autoThresholds = updated;
    runtimeState.statusDirty = true;
    runtimeState.sensorDirty = true;
    xSemaphoreGive(stateMutex);

    Serial.printf(
      "[CONFIG] Thresholds updated day=%.1f night=%.1f wind=%.1f\n",
      updated.lightDayPercent,
      updated.lightNightPercent,
      updated.windStrongKmh
    );
    return true;
  }

  CommandType parseCommandType(String payload) {
    payload = extractCommandToken(payload);
    payload.toUpperCase();

    if (payload == "OPEN") {
      return CMD_OPEN;
    }
    if (payload == "CLOSE") {
      return CMD_CLOSE;
    }
    if (payload == "STOP") {
      return CMD_STOP;
    }
    if (payload == "AUTO_ON") {
      return CMD_AUTO_ON;
    }
    if (payload == "AUTO_OFF") {
      return CMD_AUTO_OFF;
    }
    return CMD_NONE;
  }

  void mqttCallback(char* topic, byte* payload, unsigned int length) {
    char buffer[384] = {0};
    const unsigned int safeLength = length >= sizeof(buffer) ? sizeof(buffer) - 1 : length;
    memcpy(buffer, payload, safeLength);
    buffer[safeLength] = '\0';

    if (strcmp(topic, AppConfig::TOPIC_COMMAND) == 0) {
      const String payloadText(buffer);
      if (payloadContainsConfig(payloadText)) {
        applyConfigMessage(payloadText);
        return;
      }

      const CommandType commandType = parseCommandType(String(buffer));
      enqueueCommand(commandType, "mqtt");
    }
  }

  void ensureWiFi(unsigned long now) {
    const wl_status_t wifiStatus = WiFi.status();

    if (wifiStatus == WL_CONNECTED) {
      xSemaphoreTake(stateMutex, portMAX_DELAY);
      if (!runtimeState.wifiConnected) {
        runtimeState.statusDirty = true;
      }
      runtimeState.wifiConnected = true;
      runtimeState.wifiRssi = WiFi.RSSI();
      xSemaphoreGive(stateMutex);
      return;
    }

    xSemaphoreTake(stateMutex, portMAX_DELAY);
    const bool shouldAttempt = (now - runtimeState.lastWiFiAttemptMs) >= AppConfig::WIFI_RECONNECT_INTERVAL_MS;
    if (runtimeState.wifiConnected || runtimeState.mqttConnected) {
      runtimeState.statusDirty = true;
    }
    runtimeState.wifiConnected = false;
    runtimeState.mqttConnected = false;
    runtimeState.wifiRssi = 0;
    if (shouldAttempt) {
      runtimeState.lastWiFiAttemptMs = now;
    }
    xSemaphoreGive(stateMutex);

    if (shouldAttempt) {
      Serial.println("[NET] Reconnecting WiFi");
      WiFi.disconnect(false, false);
      WiFi.begin(AppConfig::WIFI_SSID, AppConfig::WIFI_PASSWORD);
    }
  }

  bool mqttConnect() {
    if (strlen(AppConfig::MQTT_USER) > 0) {
      return mqttClient.connect(
        mqttClientId,
        AppConfig::MQTT_USER,
        AppConfig::MQTT_PASSWORD,
        AppConfig::TOPIC_TARP,
        1,
        true,
        "{\"online\":false}"
      );
    }

    return mqttClient.connect(
      mqttClientId,
      AppConfig::TOPIC_TARP,
      1,
      true,
      "{\"online\":false}"
    );
  }

  void ensureMqtt(unsigned long now) {
    if (WiFi.status() != WL_CONNECTED) {
      return;
    }

    if (mqttClient.connected()) {
      xSemaphoreTake(stateMutex, portMAX_DELAY);
      if (!runtimeState.mqttConnected) {
        runtimeState.statusDirty = true;
      }
      runtimeState.mqttConnected = true;
      xSemaphoreGive(stateMutex);
      return;
    }

    xSemaphoreTake(stateMutex, portMAX_DELAY);
    const bool shouldAttempt = (now - runtimeState.lastMqttAttemptMs) >= AppConfig::MQTT_RECONNECT_INTERVAL_MS;
    runtimeState.mqttConnected = false;
    runtimeState.statusDirty = true;
    if (shouldAttempt) {
      runtimeState.lastMqttAttemptMs = now;
    }
    xSemaphoreGive(stateMutex);

    if (!shouldAttempt) {
      return;
    }

    Serial.println("[NET] Reconnecting MQTT");
    if (mqttConnect()) {
      mqttClient.subscribe(AppConfig::TOPIC_COMMAND, 1);
      xSemaphoreTake(stateMutex, portMAX_DELAY);
      runtimeState.mqttConnected = true;
      runtimeState.statusDirty = true;
      runtimeState.sensorDirty = true;
      xSemaphoreGive(stateMutex);
      Serial.println("[NET] MQTT connected");
    } else {
      Serial.printf("[NET] MQTT connect failed rc=%d\n", mqttClient.state());
    }
  }

  bool publishPayload(const char* topic, const char* payload, bool retained) {
    if (!mqttClient.connected()) {
      return false;
    }

    return mqttClient.publish(topic, payload, retained);
  }

  void publishSensorTelemetry(bool force) {
    const RuntimeSnapshot runtime = copyRuntimeState();
    if (!runtime.mqttConnected) {
      return;
    }

    const unsigned long now = millis();
    if (!force && !runtime.sensorDirty && (now - runtime.lastSensorPublishMs) < AppConfig::SENSOR_PUBLISH_INTERVAL_MS) {
      return;
    }

    const SensorSnapshot sensors = copySensorState();
    char rainPayload[96];
    char lightPayload[128];
    char windPayload[128];

    snprintf(
      rainPayload,
      sizeof(rainPayload),
      "{\"detected\":%s,\"raw\":%u,\"at\":%lu}",
      sensors.rainDetected ? "true" : "false",
      sensors.rainRaw,
      now
    );

    snprintf(
      lightPayload,
      sizeof(lightPayload),
      "{\"raw\":%u,\"percent\":%.1f,\"isNight\":%s,\"at\":%lu}",
      sensors.lightRaw,
      sensors.lightPercent,
      sensors.isNight ? "true" : "false",
      now
    );

    snprintf(
      windPayload,
      sizeof(windPayload),
      "{\"raw\":%u,\"voltage\":%.2f,\"speed\":%.1f,\"at\":%lu}",
      sensors.windRaw,
      sensors.windVoltage,
      sensors.windSpeed,
      now
    );

    publishPayload(AppConfig::TOPIC_RAIN, rainPayload, true);
    publishPayload(AppConfig::TOPIC_LIGHT, lightPayload, true);
    publishPayload(AppConfig::TOPIC_WIND, windPayload, true);

    xSemaphoreTake(stateMutex, portMAX_DELAY);
    runtimeState.sensorDirty = false;
    runtimeState.lastSensorPublishMs = now;
    xSemaphoreGive(stateMutex);
  }

  void publishStatusTelemetry(bool force) {
    const RuntimeSnapshot runtime = copyRuntimeState();
    if (!runtime.mqttConnected) {
      return;
    }

    const unsigned long now = millis();
    if (!force && !runtime.statusDirty && (now - runtime.lastStatusPublishMs) < AppConfig::STATUS_PUBLISH_INTERVAL_MS) {
      return;
    }

    char modePayload[96];
    char tarpPayload[192];

    snprintf(
      modePayload,
      sizeof(modePayload),
      "{\"mode\":\"%s\",\"at\":%lu}",
      modeToString(runtime.mode),
      now
    );

    snprintf(
      tarpPayload,
      sizeof(tarpPayload),
      "{\"tarpState\":\"%s\",\"motorState\":\"%s\",\"limitOpen\":%s,\"limitClose\":%s,\"online\":true,\"wifiConnected\":%s,\"rssi\":%ld,\"at\":%lu}",
      tarpStateToString(runtime.tarpState),
      motorStateToString(runtime.motorState),
      runtime.limitOpen ? "true" : "false",
      runtime.limitClose ? "true" : "false",
      runtime.wifiConnected ? "true" : "false",
      static_cast<long>(runtime.wifiRssi),
      now
    );

    publishPayload(AppConfig::TOPIC_MODE, modePayload, true);
    publishPayload(AppConfig::TOPIC_TARP, tarpPayload, true);

    xSemaphoreTake(stateMutex, portMAX_DELAY);
    runtimeState.statusDirty = false;
    runtimeState.lastStatusPublishMs = now;
    xSemaphoreGive(stateMutex);
  }

  void handleCommand(const CommandMessage& message, unsigned long now) {
    switch (message.type) {
      case CMD_OPEN:
        xSemaphoreTake(stateMutex, portMAX_DELAY);
        runtimeState.mode = MODE_MANUAL;
        runtimeState.statusDirty = true;
        xSemaphoreGive(stateMutex);
        beginOpenMotion(now);
        break;
      case CMD_CLOSE:
        xSemaphoreTake(stateMutex, portMAX_DELAY);
        runtimeState.mode = MODE_MANUAL;
        runtimeState.statusDirty = true;
        xSemaphoreGive(stateMutex);
        beginCloseMotion(now);
        break;
      case CMD_STOP:
        xSemaphoreTake(stateMutex, portMAX_DELAY);
        runtimeState.mode = MODE_MANUAL;
        runtimeState.statusDirty = true;
        xSemaphoreGive(stateMutex);
        stopMotor(message.source);
        break;
      case CMD_AUTO_ON:
        xSemaphoreTake(stateMutex, portMAX_DELAY);
        runtimeState.mode = MODE_AUTO;
        runtimeState.statusDirty = true;
        xSemaphoreGive(stateMutex);
        Serial.println("[CTRL] Auto mode enabled");
        break;
      case CMD_AUTO_OFF:
        xSemaphoreTake(stateMutex, portMAX_DELAY);
        runtimeState.mode = MODE_MANUAL;
        runtimeState.statusDirty = true;
        xSemaphoreGive(stateMutex);
        Serial.println("[CTRL] Auto mode disabled");
        break;
      default:
        break;
    }
  }

  void evaluateAutomaticLogic(unsigned long now) {
    const SensorSnapshot sensors = copySensorState();
    const RuntimeSnapshot runtime = copyRuntimeState();
    const AutoThresholds thresholds = copyAutoThresholds();

    if (runtime.mode != MODE_AUTO) {
      return;
    }

    if ((now - runtime.lastAutoEvalMs) < AppConfig::AUTO_DECISION_INTERVAL_MS) {
      return;
    }

    xSemaphoreTake(stateMutex, portMAX_DELAY);
    runtimeState.lastAutoEvalMs = now;
    xSemaphoreGive(stateMutex);

    const bool strongWind = sensors.windSpeed >= thresholds.windStrongKmh;
    const bool sunny = sensors.lightPercent >= thresholds.lightDayPercent;
    const bool shouldCloseForNight = sensors.isNight && !sensors.rainDetected;
    const bool shouldOpen = sensors.rainDetected || sunny;

    if (strongWind) {
      if (runtime.tarpState != TARP_CLOSED && runtime.tarpState != TARP_CLOSING) {
        beginCloseMotion(now);
      }
      return;
    }

    if (shouldCloseForNight) {
      if (runtime.tarpState != TARP_CLOSED && runtime.tarpState != TARP_CLOSING) {
        beginCloseMotion(now);
      }
      return;
    }

    if (shouldOpen && runtime.tarpState != TARP_OPEN && runtime.tarpState != TARP_OPENING) {
      beginOpenMotion(now);
    }
  }

  void taskSensors(void* parameter) {
    (void) parameter;
    unsigned long lastRun = 0;

    for (;;) {
      const unsigned long now = millis();
      if ((now - lastRun) >= AppConfig::SENSOR_SAMPLE_INTERVAL_MS) {
        lastRun = now;

        const uint16_t rainRaw = readRainPin() ? 1 : 0;
        const uint16_t lightRaw = analogRead(AppConfig::PIN_LDR);
        const uint16_t windRaw = analogRead(AppConfig::PIN_WIND);

        filteredLightRaw = filteredLightRaw == 0.0f ? lightRaw : applyFilter(filteredLightRaw, lightRaw, AppConfig::LIGHT_FILTER_ALPHA);
        filteredWindRaw = filteredWindRaw == 0.0f ? windRaw : applyFilter(filteredWindRaw, windRaw, AppConfig::WIND_FILTER_ALPHA);

        const float lightPercent = computeLightPercent(static_cast<uint16_t>(filteredLightRaw));
        const float windVoltage = (filteredWindRaw / 4095.0f) * 3.3f;
        const float windSpeed = computeWindSpeed(windVoltage);
        const AutoThresholds thresholds = copyAutoThresholds();

        SensorSnapshot current = copySensorState();
        bool isNight = current.isNight;
        if (isNight) {
          isNight = lightPercent < thresholds.lightDayPercent;
        } else {
          isNight = lightPercent <= thresholds.lightNightPercent;
        }

        xSemaphoreTake(stateMutex, portMAX_DELAY);
        sensorState.rainDetected = rainRaw > 0;
        sensorState.rainRaw = rainRaw;
        sensorState.lightRaw = static_cast<uint16_t>(filteredLightRaw);
        sensorState.lightPercent = lightPercent;
        sensorState.isNight = isNight;
        sensorState.windRaw = static_cast<uint16_t>(filteredWindRaw);
        sensorState.windVoltage = windVoltage;
        sensorState.windSpeed = windSpeed;
        sensorState.updatedAtMs = now;
        runtimeState.sensorDirty = true;
        runtimeState.wifiRssi = WiFi.status() == WL_CONNECTED ? WiFi.RSSI() : 0;
        xSemaphoreGive(stateMutex);
      }

      vTaskDelay(pdMS_TO_TICKS(10));
    }
  }

  void processButton(ButtonTracker& button, unsigned long now) {
    const bool reading = digitalRead(button.pin);

    if (reading != button.lastReading) {
      button.lastDebounceMs = now;
      button.lastReading = reading;
    }

    if ((now - button.lastDebounceMs) < AppConfig::BUTTON_DEBOUNCE_MS) {
      return;
    }

    if (reading != button.stableState) {
      button.stableState = reading;

      if (button.stableState == LOW) {
        if (button.isAutoToggle) {
          const RuntimeSnapshot runtime = copyRuntimeState();
          enqueueCommand(runtime.mode == MODE_AUTO ? CMD_AUTO_OFF : CMD_AUTO_ON, "button");
        } else {
          enqueueCommand(button.pressCommand, "button");
        }
      }
    }
  }

  void taskButtons(void* parameter) {
    (void) parameter;
    for (;;) {
      const unsigned long now = millis();
      for (ButtonTracker& button : buttons) {
        processButton(button, now);
      }
      vTaskDelay(pdMS_TO_TICKS(AppConfig::BUTTON_SCAN_INTERVAL_MS));
    }
  }

  void taskControl(void* parameter) {
    (void) parameter;
    CommandMessage command;

    for (;;) {
      const unsigned long now = millis();

      while (xQueueReceive(commandQueue, &command, 0) == pdPASS) {
        handleCommand(command, now);
      }

      xSemaphoreTake(stateMutex, portMAX_DELAY);
      runtimeState.limitOpen = readLimitPin(AppConfig::PIN_LIMIT_OPEN);
      runtimeState.limitClose = readLimitPin(AppConfig::PIN_LIMIT_CLOSE);
      const MotorState motorState = runtimeState.motorState;
      const unsigned long motorStartMs = runtimeState.motorStartMs;
      const bool limitOpen = runtimeState.limitOpen;
      const bool limitClose = runtimeState.limitClose;
      xSemaphoreGive(stateMutex);

      if (motorState == MOTOR_OPENING && limitOpen) {
        stopMotor("open limit reached");
      } else if (motorState == MOTOR_CLOSING && limitClose) {
        stopMotor("close limit reached");
      } else if (motorState != MOTOR_STOPPED && (now - motorStartMs) >= AppConfig::MOTOR_TIMEOUT_MS) {
        stopMotor("motor timeout");
      }

      evaluateAutomaticLogic(now);
      vTaskDelay(pdMS_TO_TICKS(AppConfig::CONTROL_INTERVAL_MS));
    }
  }

  void taskMQTT(void* parameter) {
    (void) parameter;

    for (;;) {
      const unsigned long now = millis();
      ensureWiFi(now);

      if (WiFi.status() == WL_CONNECTED) {
        mqttClient.loop();
        ensureMqtt(now);
        publishSensorTelemetry(false);
        publishStatusTelemetry(false);
      }

      vTaskDelay(pdMS_TO_TICKS(AppConfig::MQTT_LOOP_INTERVAL_MS));
    }
  }

  void configurePins() {
    pinMode(AppConfig::PIN_RAIN, INPUT_PULLUP);
    pinMode(AppConfig::PIN_LDR, INPUT);
    pinMode(AppConfig::PIN_WIND, INPUT);
    pinMode(AppConfig::PIN_LIMIT_OPEN, INPUT_PULLUP);
    pinMode(AppConfig::PIN_LIMIT_CLOSE, INPUT_PULLUP);
    pinMode(AppConfig::PIN_BUTTON_OPEN, INPUT_PULLUP);
    pinMode(AppConfig::PIN_BUTTON_CLOSE, INPUT_PULLUP);
    pinMode(AppConfig::PIN_BUTTON_AUTO, INPUT_PULLUP);
    pinMode(AppConfig::PIN_MOTOR_IN1, OUTPUT);
    pinMode(AppConfig::PIN_MOTOR_IN2, OUTPUT);
    pinMode(AppConfig::PIN_MOTOR_EN, OUTPUT);
    setMotorOutputs(MOTOR_STOPPED);
  }

  void setupRuntimeState() {
    runtimeState.mode = MODE_AUTO;
    runtimeState.limitOpen = readLimitPin(AppConfig::PIN_LIMIT_OPEN);
    runtimeState.limitClose = readLimitPin(AppConfig::PIN_LIMIT_CLOSE);
    runtimeState.tarpState = runtimeState.limitOpen ? TARP_OPEN : (runtimeState.limitClose ? TARP_CLOSED : TARP_UNKNOWN);
    runtimeState.motorState = MOTOR_STOPPED;
    runtimeState.wifiConnected = false;
    runtimeState.mqttConnected = false;
    runtimeState.wifiRssi = 0;
    runtimeState.sensorDirty = true;
    runtimeState.statusDirty = true;
  }

  void setup() {
    Serial.begin(115200);
    delay(50);

    analogReadResolution(12);
    configurePins();

    stateMutex = xSemaphoreCreateMutex();
    commandQueue = xQueueCreate(12, sizeof(CommandMessage));
    setupRuntimeState();

    const uint64_t mac = ESP.getEfuseMac();
    snprintf(
      mqttClientId,
      sizeof(mqttClientId),
      "esp32-smart-tarp-%04X",
      static_cast<uint16_t>(mac & 0xFFFF)
    );

    WiFi.mode(WIFI_STA);
    WiFi.setSleep(false);
    WiFi.begin(AppConfig::WIFI_SSID, AppConfig::WIFI_PASSWORD);

    wifiClient.setInsecure();
    mqttClient.setServer(AppConfig::MQTT_HOST, AppConfig::MQTT_PORT);
    mqttClient.setBufferSize(384);
    mqttClient.setCallback(mqttCallback);

    xTaskCreatePinnedToCore(taskSensors, "taskSensors", 4096, nullptr, 1, nullptr, 1);
    xTaskCreatePinnedToCore(taskButtons, "taskButtons", 3072, nullptr, 2, nullptr, 1);
    xTaskCreatePinnedToCore(taskControl, "taskControl", 4096, nullptr, 2, nullptr, 1);
    xTaskCreatePinnedToCore(taskMQTT, "taskMQTT", 10240, nullptr, 1, nullptr, 0);

    Serial.println("[BOOT] Smart tarp controller started");
  }

  void loop() {
    vTaskDelay(pdMS_TO_TICKS(1000));
  }
