import { Router, Signal, Wifi } from "lucide-react";
import { formatRelativeTime } from "../utils/formatters";

const Badge = ({ ok, label }) => (
  <div
    className={`rounded-full border px-3 py-1 text-xs uppercase tracking-[0.22em] ${
      ok
        ? "border-lime-400/30 bg-lime-500/10 text-lime-300"
        : "border-red-400/30 bg-red-500/10 text-red-300"
    }`}
  >
    {label}
  </div>
);

export default function ConnectionPanel({ connections, socketConnected }) {
  const { esp32, device } = connections;

  return (
    <div className="glass-panel p-6">
      <div className="mb-5 flex items-center justify-between">
        <h3 className="font-display text-xl font-semibold uppercase tracking-[0.18em] text-slate-900 dark:text-slate-100">
          Connectivity
        </h3>
        <div className="text-xs uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">Signal layer</div>
      </div>
      <div className="grid gap-4">
        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-4">
          <div className="flex items-center gap-3">
            <Router className="h-5 w-5 text-cyan-300" />
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Node MQTT Broker</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{esp32.brokerUrl || "Set MQTT_BROKER_URL"}</div>
            </div>
          </div>
          <Badge ok={esp32.connected} label={esp32.connected ? "Online" : "Offline"} />
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-4">
          <div className="flex items-center gap-3">
            <Wifi className="h-5 w-5 text-cyan-300" />
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">ESP32 MQTT Device</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">RSSI {device.rssi ?? "--"} dBm</div>
            </div>
          </div>
          <Badge ok={device.wifiConnected} label={device.wifiConnected ? "Linked" : "Lost"} />
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-4">
          <div className="flex items-center gap-3">
            <Signal className="h-5 w-5 text-cyan-300" />
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Dashboard Socket</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Last device heartbeat {formatRelativeTime(device.lastSeenAt)}</div>
            </div>
          </div>
          <Badge ok={socketConnected} label={socketConnected ? "Streaming" : "Waiting"} />
        </div>
      </div>
    </div>
  );
}
