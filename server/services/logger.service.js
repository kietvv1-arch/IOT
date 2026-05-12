const formatMeta = (meta) => {
  if (!meta) {
    return "";
  }

  try {
    return ` ${JSON.stringify(meta)}`;
  } catch (error) {
    return ` {"loggerError":"Failed to stringify metadata","message":"${error.message}"}`;
  }
};

const write = (level, message, meta) => {
  const timestamp = new Date().toISOString();
  const line = `[${timestamp}] [${level}] ${message}${formatMeta(meta)}`;
  const writer = level === "ERROR" ? console.error : console.log;
  writer(line);
};

module.exports = {
  info(message, meta) {
    write("INFO", message, meta);
  },
  warn(message, meta) {
    write("WARN", message, meta);
  },
  error(message, meta) {
    write("ERROR", message, meta);
  }
};
