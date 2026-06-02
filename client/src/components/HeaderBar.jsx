import { LogOut, MoonStar, SunMedium, UserCog, Wifi, WifiOff } from "lucide-react";
import { formatRelativeTime } from "../utils/formatters";
import InstallAppButton from "./InstallAppButton";

export default function HeaderBar({ isDark, toggleTheme, socketConnected, lastSeenAt, user, onLogout }) {
  return (
    <header className="glass-panel mb-6 flex flex-col gap-5 p-4 sm:mb-8 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <div className="mb-2 text-xs uppercase tracking-[0.34em] text-cyan-300">Industrial IoT Tarp Control</div>
        <h1 className="font-display text-3xl font-bold uppercase tracking-[0.12em] text-slate-900 dark:text-white sm:text-4xl">
          Smart Tarp Dashboard
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          Realtime telemetry and motion control for an ESP32-driven tarp system over MQTT, REST and Socket.IO.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <InstallAppButton />
        <div className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-700 dark:text-slate-300">
          Last device signal: {formatRelativeTime(lastSeenAt)}
        </div>
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-700 dark:text-slate-200">
          <UserCog className="h-4 w-4 text-cyan-300" />
          <span className="font-medium">{user.username}</span>
          <span className="text-slate-500 dark:text-slate-400">/</span>
          <span>{user.label}</span>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-700 dark:text-slate-200">
          {socketConnected ? (
            <>
              <Wifi className="h-4 w-4 text-lime-300" />
              WebSocket live
            </>
          ) : (
            <>
              <WifiOff className="h-4 w-4 text-red-300" />
              Reconnecting
            </>
          )}
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-full border border-white/10 bg-white/5 p-3 text-slate-700 transition hover:border-cyan-300/40 hover:text-cyan-200 dark:text-slate-200"
          aria-label="Doi giao dien sang toi hoac sang"
        >
          {isDark ? <SunMedium className="h-5 w-5" /> : <MoonStar className="h-5 w-5" />}
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="rounded-full border border-white/10 bg-white/5 p-3 text-slate-700 transition hover:border-red-300/40 hover:text-red-300 dark:text-slate-200"
          aria-label="Logout"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
