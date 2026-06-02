import { io } from "socket.io-client";

const resolveSocketUrl = () => {
  const configuredUrl = import.meta.env.VITE_SOCKET_URL;
  if (!configuredUrl || typeof window === "undefined") {
    return configuredUrl || window.location.origin;
  }

  const pageHost = window.location.hostname;
  if (pageHost === "localhost" || pageHost === "127.0.0.1") {
    return configuredUrl;
  }

  try {
    const parsed = new URL(configuredUrl, window.location.origin);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      parsed.hostname = pageHost;
      return parsed.toString();
    }
  } catch (error) {
    return configuredUrl;
  }

  return configuredUrl;
};

export const createRealtimeSocket = (token) =>
  io(resolveSocketUrl(), {
    auth: {
      token
    },
    autoConnect: false,
    transports: ["websocket", "polling"]
  });
