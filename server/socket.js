const { Server } = require("socket.io");
const { PERMISSIONS, roleCan } = require("./config/permissions");
const { verifyToken } = require("./services/auth.service");

module.exports = (httpServer, { stateService, logger, onSocketCommand }) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || "*",
      methods: ["GET", "POST"]
    }
  });

  io.on("connection", (socket) => {
    let user;
    try {
      user = verifyToken(socket.handshake.auth?.token);
    } catch (error) {
      socket.emit("auth:error", {
        success: false,
        message: error.message
      });
      socket.disconnect(true);
      return;
    }

    logger.info("Socket client connected", { socketId: socket.id, username: user.username, role: user.role });
    socket.emit("state:init", stateService.getState());

    socket.on("control:command", async (payload) => {
      try {
        if (!roleCan(user.role, PERMISSIONS.CONTROL_TARP)) {
          const error = new Error("Role does not have permission for this action");
          error.statusCode = 403;
          throw error;
        }

        const command = payload?.command;
        await onSocketCommand(command, `${user.username}:${user.role}:socket-client`);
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
      logger.info("Socket client disconnected", { socketId: socket.id, username: user.username, role: user.role });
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
