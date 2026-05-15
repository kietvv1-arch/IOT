const { COMMANDS } = require("../config/constants");

class ControlService {
  constructor({ commandTransport, stateService, logger }) {
    this.commandTransport = commandTransport;
    this.stateService = stateService;
    this.logger = logger;
  }

  validateCommand(command) {
    const normalized = String(command || "").trim().toUpperCase();

    if (!Object.values(COMMANDS).includes(normalized)) {
      const error = new Error(`Unsupported command: ${command}`);
      error.statusCode = 400;
      throw error;
    }

    return normalized;
  }

  async dispatch(command, source = "api") {
    const normalized = this.validateCommand(command);
    this.stateService.registerCommand(normalized, source, "QUEUED");

    try {
      const result = await this.commandTransport.publishCommand(normalized, source);
      const status = result?.queued ? "QUEUED" : "SENT";
      this.stateService.markCommandStatus(status);
      this.logger.info("Control command accepted", { command: normalized, source, status });
      return normalized;
    } catch (error) {
      this.stateService.markCommandStatus("FAILED");
      this.logger.error("Control command failed", {
        command: normalized,
        source,
        error: error.message
      });
      throw error;
    }
  }
}

module.exports = ControlService;
