const polarToCartesian = (centerX, centerY, radius, angleInDegrees) => {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians)
  };
};

const describeArc = (x, y, radius, startAngle, endAngle) => {
  const start = polarToCartesian(x, y, radius, endAngle);
  const end = polarToCartesian(x, y, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
};

export default function WindGauge({ value }) {
  const max = 40;
  const clamped = Math.max(0, Math.min(max, Number(value || 0)));
  const angle = -110 + (clamped / max) * 220;
  const needle = polarToCartesian(110, 110, 66, angle);

  return (
    <div className="glass-panel p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-display text-xl font-semibold uppercase tracking-[0.18em] text-slate-900 dark:text-slate-100">
          Wind Gauge
        </h3>
        <span className="rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1 text-xs uppercase tracking-[0.2em] text-cyan-300">
          Realtime
        </span>
      </div>
      <div className="flex flex-col items-center">
        <svg viewBox="0 0 220 150" className="w-full max-w-[240px] overflow-visible">
          <path d={describeArc(110, 110, 82, -110, 110)} fill="none" stroke="rgba(148, 163, 184, 0.18)" strokeWidth="16" />
          <path d={describeArc(110, 110, 82, -110, -25)} fill="none" stroke="rgba(132, 204, 22, 0.85)" strokeWidth="16" />
          <path d={describeArc(110, 110, 82, -25, 40)} fill="none" stroke="rgba(245, 158, 11, 0.9)" strokeWidth="16" />
          <path d={describeArc(110, 110, 82, 40, 110)} fill="none" stroke="rgba(239, 68, 68, 0.9)" strokeWidth="16" />
          <line x1="110" y1="110" x2={needle.x} y2={needle.y} stroke="#e2e8f0" strokeWidth="5" strokeLinecap="round" />
          <circle cx="110" cy="110" r="8" fill="#f8fafc" />
        </svg>
        <div className="-mt-2 text-center">
          <div className="font-display text-4xl font-bold text-slate-900 dark:text-white">{clamped.toFixed(1)}</div>
          <div className="text-xs uppercase tracking-[0.32em] text-slate-500 dark:text-slate-400">km/h</div>
        </div>
      </div>
    </div>
  );
}
