import { io } from "socket.io-client";

export const createRealtimeSocket = () =>
  io(import.meta.env.VITE_SOCKET_URL || window.location.origin, {
    autoConnect: false,
    transports: ["websocket", "polling"]
  });
