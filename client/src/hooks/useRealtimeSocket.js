import { useEffect, useRef, useState } from "react";
import { createRealtimeSocket } from "../services/socket";

export default function useRealtimeSocket({ token, onStateUpdate, onCommandAck, onAuthError }) {
  const [connected, setConnected] = useState(false);
  const stateUpdateRef = useRef(onStateUpdate);
  const commandAckRef = useRef(onCommandAck);
  const authErrorRef = useRef(onAuthError);

  useEffect(() => {
    stateUpdateRef.current = onStateUpdate;
    commandAckRef.current = onCommandAck;
    authErrorRef.current = onAuthError;
  }, [onStateUpdate, onCommandAck, onAuthError]);

  useEffect(() => {
    if (!token) {
      return undefined;
    }

    const socket = createRealtimeSocket(token);

    socket.connect();

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("state:init", (state) => stateUpdateRef.current?.(state));
    socket.on("state:update", (payload) => stateUpdateRef.current?.(payload.state));
    socket.on("command:ack", (payload) => {
      commandAckRef.current?.(payload);
    });
    socket.on("auth:error", (payload) => {
      authErrorRef.current?.(payload);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      setConnected(false);
    };
  }, [token]);

  return {
    connected
  };
}
