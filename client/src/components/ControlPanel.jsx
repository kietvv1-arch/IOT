import { Loader2, PauseCircle, PlayCircle, ShieldCheck, ToggleLeft, ToggleRight } from "lucide-react";
import { getRoleLabel } from "../utils/permissions";

const controlItems = [
  { label: "Open", command: "OPEN", tone: "bg-lime-500/15 text-lime-300 border-lime-400/30", icon: PlayCircle },
  { label: "Close", command: "CLOSE", tone: "bg-red-500/15 text-red-300 border-red-400/30", icon: ToggleLeft },
  { label: "Stop", command: "STOP", tone: "bg-amber-500/15 text-amber-300 border-amber-400/30", icon: PauseCircle },
  { label: "Auto On", command: "AUTO_ON", tone: "bg-cyan-500/15 text-cyan-300 border-cyan-400/30", icon: ShieldCheck },
  { label: "Auto Off", command: "AUTO_OFF", tone: "bg-slate-500/15 text-slate-200 border-slate-400/30", icon: ToggleRight }
];

export default function ControlPanel({ sendingCommand, onSendCommand, activeMode, role, canControl }) {
  const controlsDisabled = sendingCommand || !canControl;

  return (
    <div className="glass-panel p-4 sm:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h3 className="font-display text-xl font-semibold uppercase tracking-[0.18em] text-slate-900 dark:text-slate-100">
            Control Console
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {canControl
              ? "Manual commands always override auto logic until AUTO_ON is sent again."
              : `${getRoleLabel(role)} role is read-only and cannot send control commands.`}
          </p>
        </div>
        <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.25em] text-slate-700 dark:text-slate-300">
          {activeMode}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
        {controlItems.map(({ label, command, tone, icon: Icon }) => (
          <button
            key={command}
            type="button"
            onClick={() => canControl && onSendCommand(command)}
            disabled={controlsDisabled}
            className={`flex items-center justify-between rounded-2xl border px-4 py-4 text-left transition duration-300 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 ${tone}`}
          >
            <div>
              <div className="font-display text-lg font-semibold uppercase tracking-[0.14em]">{label}</div>
              <div className="mt-1 text-xs tracking-[0.18em] text-slate-500 dark:text-slate-400">{command}</div>
            </div>
            {sendingCommand ? <Loader2 className="h-5 w-5 animate-spin" /> : <Icon className="h-5 w-5" />}
          </button>
        ))}
      </div>
    </div>
  );
}
