import { useEffect, useRef, useState } from "react";
import { createRealtimeSocket } from "../services/socket";

export default function useRealtimeSocket({ onStateUpdate, onCommandAck }) {
  const [socket] = useState(() => createRealtimeSocket());
  const [connected, setConnected] = useState(false);
  const stateUpdateRef = useRef(onStateUpdate);
  const commandAckRef = useRef(onCommandAck);

  useEffect(() => {
    stateUpdateRef.current = onStateUpdate;
    commandAckRef.current = onCommandAck;
  }, [onStateUpdate, onCommandAck]);

  useEffect(() => {
    socket.connect();

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("state:init", (state) => stateUpdateRef.current?.(state));
    socket.on("state:update", (payload) => stateUpdateRef.current?.(payload.state));
    socket.on("command:ack", (payload) => {
      commandAckRef.current?.(payload);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [socket]);

  return {
    connected,
    socket
  };
}
