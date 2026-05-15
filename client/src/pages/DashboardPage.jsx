import { useEffect, useState } from "react";
import {
  CloudRain,
  Gauge,
  Lightbulb,
  Radio,
  Shield,
  Wind
} from "lucide-react";
import toast from "react-hot-toast";
import HeaderBar from "../components/HeaderBar";
import StatusCard from "../components/StatusCard";
import WindGauge from "../components/WindGauge";
import RealtimeChart from "../components/RealtimeChart";
import ControlPanel from "../components/ControlPanel";
import ConnectionPanel from "../components/ConnectionPanel";
import LoadingScreen from "../components/LoadingScreen";
import useDarkMode from "../hooks/useDarkMode";
import useRealtimeSocket from "../hooks/useRealtimeSocket";
import { fetchSystemState, sendSystemCommand } from "../services/api";
import { formatWind, toPercent } from "../utils/formatters";

const initialState = {
  mode: "AUTO",
  tarp: { state: "UNKNOWN", limitOpen: false, limitClose: false, updatedAt: null },
  motor: { state: "STOPPED", running: false, direction: "STOPPED", lastChangedAt: null },
  sensors: {
    rainDetected: false,
    rainRaw: 0,
    lightRaw: 0,
    lightPercent: 0,
    isNight: false,
    windRaw: 0,
    windVoltage: 0,
    windSpeed: 0,
    updatedAt: null
  },
  connections: {
    esp32: { connected: false, brokerUrl: null, commandTopic: null, stateTopic: null, lastConnectedAt: null, lastDisconnectedAt: null },
    device: { online: false, wifiConnected: false, rssi: null, lastSeenAt: null }
  },
  lastCommand: null,
  history: []
};

export default function DashboardPage() {
  const [systemState, setSystemState] = useState(initialState);
  const [isLoading, setIsLoading] = useState(true);
  const [sendingCommand, setSendingCommand] = useState(false);
  const { isDark, toggleTheme } = useDarkMode();

  const onStateUpdate = (nextState) => {
    setSystemState((current) => ({
      ...current,
      ...nextState
    }));
  };

  const { connected: socketConnected } = useRealtimeSocket({
    onStateUpdate,
    onCommandAck: (payload) => {
      if (!payload.success) {
        toast.error(payload.message || "Socket command failed");
      }
    }
  });

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchSystemState();
        setSystemState(data);
      } catch (error) {
        toast.error(error.response?.data?.message || "Failed to fetch system state");
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, []);

  const handleSendCommand = async (command) => {
    try {
      setSendingCommand(true);
      const response = await sendSystemCommand(command);
      toast.success(response.message);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to send command");
    } finally {
      setSendingCommand(false);
    }
  };

  if (isLoading) {
    return <LoadingScreen />;
  }

  const { sensors, tarp, motor, connections, mode, history, lastCommand } = systemState;

  return (
    <main className="relative z-10 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <HeaderBar
          isDark={isDark}
          toggleTheme={toggleTheme}
          socketConnected={socketConnected}
          lastSeenAt={connections.device.lastSeenAt}
        />

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatusCard
            title="Tarp State"
            value={tarp.state}
            helper={`Motor ${motor.state.toLowerCase()} | Open limit ${tarp.limitOpen ? "active" : "idle"}`}
            tone="cyan"
            icon={<Radio className="h-6 w-6" />}
          />
          <StatusCard
            title="System Mode"
            value={mode}
            helper={lastCommand ? `Last command ${lastCommand.command} from ${lastCommand.source}` : "No command sent yet"}
            tone={mode === "AUTO" ? "lime" : "amber"}
            icon={<Shield className="h-6 w-6" />}
          />
          <StatusCard
            title="Light Level"
            value={toPercent(sensors.lightPercent)}
            helper={sensors.isNight ? "Night profile active" : "Day profile active"}
            tone="amber"
            icon={<Lightbulb className="h-6 w-6" />}
          />
          <StatusCard
            title="Rain Sensor"
            value={sensors.rainDetected ? "RAIN" : "DRY"}
            helper={`Raw signal ${sensors.rainRaw}`}
            tone={sensors.rainDetected ? "red" : "lime"}
            icon={<CloudRain className="h-6 w-6" />}
          />
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
          <RealtimeChart history={history} />
          <div className="grid gap-6">
            <WindGauge value={sensors.windSpeed} />
            <ConnectionPanel connections={connections} socketConnected={socketConnected} />
          </div>
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <ControlPanel
            sendingCommand={sendingCommand}
            onSendCommand={handleSendCommand}
            activeMode={mode}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <StatusCard
              title="Wind Speed"
              value={formatWind(sensors.windSpeed)}
              helper={`Wind input raw ${sensors.windRaw} | Voltage ${Number(sensors.windVoltage || 0).toFixed(2)} V`}
              tone={sensors.windSpeed > 18 ? "red" : "cyan"}
              icon={<Wind className="h-6 w-6" />}
            />
            <StatusCard
              title="Motor Status"
              value={motor.state}
              helper={motor.running ? "Drive active" : "Motor idle"}
              tone={motor.running ? "amber" : "lime"}
              icon={<Gauge className="h-6 w-6" />}
            />
            <StatusCard
              title="MQTT Broker"
              value={connections.esp32.connected ? "CONNECTED" : "OFFLINE"}
              helper={connections.esp32.brokerUrl || "Set MQTT_BROKER_URL in server env"}
              tone={connections.esp32.connected ? "lime" : "red"}
              icon={<Radio className="h-6 w-6" />}
            />
            <StatusCard
              title="WiFi RSSI"
              value={connections.device.rssi ?? "--"}
              helper={connections.device.wifiConnected ? "ESP32 WiFi linked" : "ESP32 WiFi offline"}
              tone={connections.device.wifiConnected ? "cyan" : "red"}
              icon={<SignalIcon />}
            />
          </div>
        </section>
      </div>
    </main>
  );
}

function SignalIcon() {
  return <div className="signal-dot h-3 w-3 rounded-full bg-cyan-300 shadow-[0_0_18px_rgba(56,189,248,0.8)]" />;
}
