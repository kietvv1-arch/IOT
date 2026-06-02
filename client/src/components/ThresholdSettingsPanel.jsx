import { useEffect, useState } from "react";
import { Loader2, Save, SlidersHorizontal } from "lucide-react";

const defaultThresholds = {
  lightDayPercent: 62,
  lightNightPercent: 35,
  windStrongKmh: 18
};

const fieldConfig = [
  {
    key: "lightDayPercent",
    label: "Day light",
    unit: "%",
    min: 0,
    max: 100,
    step: 1
  },
  {
    key: "lightNightPercent",
    label: "Night light",
    unit: "%",
    min: 0,
    max: 100,
    step: 1
  },
  {
    key: "windStrongKmh",
    label: "Strong wind",
    unit: "km/h",
    min: 0,
    max: 120,
    step: 0.5
  }
];

export default function ThresholdSettingsPanel({ settings, saving, onSave }) {
  const [thresholds, setThresholds] = useState(defaultThresholds);

  useEffect(() => {
    setThresholds({
      ...defaultThresholds,
      ...(settings?.thresholds || {})
    });
  }, [settings]);

  const updateValue = (key, value) => {
    setThresholds((current) => ({
      ...current,
      [key]: value
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSave({
      thresholds: {
        lightDayPercent: Number(thresholds.lightDayPercent),
        lightNightPercent: Number(thresholds.lightNightPercent),
        windStrongKmh: Number(thresholds.windStrongKmh)
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="glass-panel p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-cyan-300">
            <SlidersHorizontal className="h-4 w-4" />
            Admin Settings
          </div>
          <h3 className="font-display text-xl font-semibold uppercase tracking-[0.16em] text-slate-900 dark:text-slate-100">
            Auto Thresholds
          </h3>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 rounded-xl border border-cyan-300/40 bg-cyan-400/15 px-3 py-2 text-sm font-semibold uppercase tracking-[0.12em] text-cyan-200 transition hover:border-cyan-200 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save
        </button>
      </div>

      <div className="grid gap-4">
        {fieldConfig.map((field) => (
          <label key={field.key} className="block">
            <div className="mb-2 flex items-center justify-between text-sm text-slate-700 dark:text-slate-300">
              <span>{field.label}</span>
              <span className="font-mono text-cyan-300">
                {thresholds[field.key]} {field.unit}
              </span>
            </div>
            <div className="grid grid-cols-[1fr_92px] gap-3">
              <input
                type="range"
                min={field.min}
                max={field.max}
                step={field.step}
                value={thresholds[field.key]}
                onChange={(event) => updateValue(field.key, event.target.value)}
                className="w-full accent-cyan-300"
              />
              <input
                type="number"
                min={field.min}
                max={field.max}
                step={field.step}
                value={thresholds[field.key]}
                onChange={(event) => updateValue(field.key, event.target.value)}
                className="rounded-lg border border-white/10 bg-white/10 px-3 py-2 text-right text-sm text-slate-900 outline-none focus:border-cyan-300/60 dark:text-slate-100"
              />
            </div>
          </label>
        ))}
      </div>

      <div className="mt-4 text-xs text-slate-500 dark:text-slate-400">
        Night light must be lower than day light. Strong wind closes the tarp in AUTO mode.
      </div>
    </form>
  );
}
