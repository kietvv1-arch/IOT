require("dotenv").config();

const http = require("http");
const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const createSystemController = require("./controllers/system.controller");
const createSystemRoutes = require("./routes/system.routes");
const StateService = require("./services/state.service");
const ControlService = require("./services/control.service");
const logger = require("./services/logger.service");
const MqttService = require("./services/mqtt.service");
const initializeSocket = require("./socket");

const bootstrap = async () => {
  const app = express();
  const server = http.createServer(app);
  const stateService = new StateService();
  const mqttService = new MqttService({ stateService, logger });
  const controlService = new ControlService({ commandTransport: mqttService, stateService, logger });
  const controller = createSystemController({ stateService, controlService, settingsTransport: mqttService });

  const allowedOrigins = String(process.env.CORS_ORIGIN || "*")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      try {
        const { hostname } = new URL(origin);
        if (hostname === "localhost" || hostname === "127.0.0.1" || /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname)) {
          callback(null, true);
          return;
        }
      } catch (error) {
        callback(error);
        return;
      }

      callback(new Error(`CORS origin not allowed: ${origin}`));
    }
  }));
  app.use(express.json({ limit: "1mb" }));

  app.use((req, res, next) => {
    logger.info("HTTP request", {
      method: req.method,
      path: req.path
    });
    next();
  });

  app.use("/api", createSystemRoutes({ controller }));

  const clientDistPath = path.join(__dirname, "..", "client", "dist");
  const clientIndexPath = path.join(clientDistPath, "index.html");

  if (fs.existsSync(clientIndexPath)) {
    app.use(express.static(clientDistPath));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api") || req.path.startsWith("/socket.io")) {
        next();
        return;
      }

      res.sendFile(clientIndexPath);
    });
  }

  app.use((req, res) => {
    res.status(404).json({
      success: false,
      message: "Route not found"
    });
  });

  app.use((error, req, res, next) => {
    logger.error("Request failed", {
      message: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    });

    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error"
    });
  });

  initializeSocket(server, {
    stateService,
    logger,
    onSocketCommand: (command, source) => controlService.dispatch(command, source)
  });

  mqttService.start();

  const port = Number(process.env.PORT || 4000);
  server.listen(port, () => {
    logger.info("Server listening", { port });
  });
};

bootstrap().catch((error) => {
  logger.error("Bootstrap failed", { error: error.message, stack: error.stack });
  process.exit(1);
});
