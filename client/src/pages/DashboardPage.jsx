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
import ThresholdSettingsPanel from "../components/ThresholdSettingsPanel";
import useDarkMode from "../hooks/useDarkMode";
import useRealtimeSocket from "../hooks/useRealtimeSocket";
import { fetchSystemState, sendSystemCommand, updateSystemSettings } from "../services/api";
import { formatWind, toPercent } from "../utils/formatters";
import { hasPermission, PERMISSIONS } from "../utils/permissions";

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
  settings: {
    thresholds: {
      lightDayPercent: 62,
      lightNightPercent: 35,
      windStrongKmh: 18
    },
    updatedAt: null,
    updatedBy: null
  },
  lastCommand: null,
  history: []
};

export default function DashboardPage({ auth, onLogout }) {
  const [systemState, setSystemState] = useState(initialState);
  const [isLoading, setIsLoading] = useState(true);
  const [sendingCommand, setSendingCommand] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const { isDark, toggleTheme } = useDarkMode();
  const role = auth.user.role;
  const canControlTarp = hasPermission(role, PERMISSIONS.CONTROL_TARP);
  const canConfigureSystem = hasPermission(role, PERMISSIONS.CONFIGURE_SYSTEM);

  const onStateUpdate = (nextState) => {
    setSystemState((current) => ({
      ...current,
      ...nextState
    }));
  };

  const { connected: socketConnected } = useRealtimeSocket({
    token: auth.token,
    onStateUpdate,
    onCommandAck: (payload) => {
      if (!payload.success) {
        toast.error(payload.message || "Socket command failed");
      }
    },
    onAuthError: (payload) => {
      toast.error(payload.message || "Socket authentication failed");
      onLogout();
    }
  });

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchSystemState(auth.token);
        setSystemState(data);
      } catch (error) {
        toast.error(error.response?.data?.message || "Failed to fetch system state");
        if (error.response?.status === 401) {
          onLogout();
        }
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, [auth.token, onLogout]);

  const handleSendCommand = async (command) => {
    if (!canControlTarp) {
      toast.error("Current role does not have permission to control the tarp");
      return;
    }

    try {
      setSendingCommand(true);
      const response = await sendSystemCommand(command, auth.token);
      toast.success(response.message);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to send command");
      if (error.response?.status === 401) {
        onLogout();
      }
    } finally {
      setSendingCommand(false);
    }
  };

  const handleSaveSettings = async (settings) => {
    try {
      setSavingSettings(true);
      const response = await updateSystemSettings(settings, auth.token);
      setSystemState((current) => ({
        ...current,
        settings: response.data
      }));
      toast.success(response.message);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to save settings");
      if (error.response?.status === 401) {
        onLogout();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  if (isLoading) {
    return <LoadingScreen />;
  }

  const { sensors, tarp, motor, connections, mode, history, lastCommand, settings } = systemState;

  return (
    <main className="relative z-10 px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <HeaderBar
          isDark={isDark}
          toggleTheme={toggleTheme}
          socketConnected={socketConnected}
          lastSeenAt={connections.device.lastSeenAt}
          user={auth.user}
          onLogout={onLogout}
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

        <section className="mt-6 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="grid gap-6">
            <ControlPanel
              sendingCommand={sendingCommand}
              onSendCommand={handleSendCommand}
              activeMode={mode}
              role={role}
              canControl={canControlTarp}
            />
            {canConfigureSystem ? (
              <ThresholdSettingsPanel
                settings={settings}
                saving={savingSettings}
                onSave={handleSaveSettings}
              />
            ) : null}
          </div>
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

        <section className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
          <RealtimeChart history={history} />
          <div className="grid gap-6">
            <WindGauge value={sensors.windSpeed} />
            <ConnectionPanel connections={connections} socketConnected={socketConnected} />
          </div>
        </section>
      </div>
    </main>
  );
}

function SignalIcon() {
  return <div className="signal-dot h-3 w-3 rounded-full bg-cyan-300 shadow-[0_0_18px_rgba(56,189,248,0.8)]" />;
}
