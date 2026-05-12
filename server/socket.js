const { Server } = require("socket.io");

module.exports = (httpServer, { stateService, logger, onSocketCommand }) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || "*",
      methods: ["GET", "POST"]
    }
  });

  io.on("connection", (socket) => {
    logger.info("Socket client connected", { socketId: socket.id });
    socket.emit("state:init", stateService.getState());

    socket.on("control:command", async (payload) => {
      try {
        const command = payload?.command;
        await onSocketCommand(command, "socket-client");
        socket.emit("command:ack", {
          success: true,
          command
        });
      } catch (error) {
        socket.emit("command:ack", {
          success: false,
          message: error.message
        });
      }
    });

    socket.on("disconnect", () => {
      logger.info("Socket client disconnected", { socketId: socket.id });
    });
  });

  stateService.on("stateChanged", ({ reason, snapshot }) => {
    io.emit("state:update", {
      reason,
      state: snapshot
    });
  });

  return io;
};
