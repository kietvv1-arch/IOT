export default function StatusCard({ title, value, helper, tone = "cyan", icon }) {
  const toneStyles = {
    cyan: "from-cyan-500/25 to-cyan-300/5 border-cyan-400/20",
    amber: "from-amber-500/25 to-amber-300/5 border-amber-400/20",
    lime: "from-lime-500/25 to-lime-300/5 border-lime-400/20",
    red: "from-red-500/25 to-red-300/5 border-red-400/20"
  };

  return (
    <div
      className={`glass-panel bg-gradient-to-br ${toneStyles[tone]} p-5 transition duration-300 hover:-translate-y-1`}
    >
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">{title}</span>
        <div className="text-slate-700 dark:text-slate-200">{icon}</div>
      </div>
      <div className="font-display text-3xl font-bold tracking-wide text-slate-900 dark:text-white">
        {value}
      </div>
      <div className="mt-2 text-sm text-slate-600 dark:text-slate-400">{helper}</div>
    </div>
  );
}
