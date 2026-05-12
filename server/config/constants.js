const COMMANDS = Object.freeze({
  OPEN: "OPEN",
  CLOSE: "CLOSE",
  STOP: "STOP",
  AUTO_ON: "AUTO_ON",
  AUTO_OFF: "AUTO_OFF"
});

const MODES = Object.freeze({
  AUTO: "AUTO",
  MANUAL: "MANUAL"
});

const TARP_STATES = Object.freeze({
  OPEN: "OPEN",
  CLOSED: "CLOSED",
  OPENING: "OPENING",
  CLOSING: "CLOSING",
  STOPPED: "STOPPED",
  UNKNOWN: "UNKNOWN"
});

const HISTORY_LIMIT = 180;

module.exports = {
  COMMANDS,
  MODES,
  TARP_STATES,
  HISTORY_LIMIT
};
