import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

export default function RealtimeChart({ history }) {
  const chartData = history.map((item) => ({
    time: new Date(item.timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    }),
    wind: Number(item.windSpeed || 0),
    light: Number(item.lightPercent || 0),
    rain: item.rainDetected ? 1 : 0
  }));

  return (
    <div className="glass-panel p-4 sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-xl font-semibold uppercase tracking-[0.18em] text-slate-900 dark:text-slate-100">
            Sensor Timeline
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Wind speed, light intensity and rain state in one rolling stream.</p>
        </div>
      </div>
      <div className="h-[260px] sm:h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <CartesianGrid stroke="rgba(148, 163, 184, 0.12)" strokeDasharray="4 4" />
            <XAxis dataKey="time" minTickGap={28} tick={{ fill: "#94a3b8", fontSize: 12 }} />
            <YAxis yAxisId="left" tick={{ fill: "#94a3b8", fontSize: 12 }} />
            <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 12 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#08101f",
                border: "1px solid rgba(56, 189, 248, 0.18)",
                borderRadius: "16px"
              }}
            />
            <Legend />
            {chartData.map((point, index) =>
              point.rain ? (
                <ReferenceArea
                  key={`${point.time}-${index}`}
                  x1={point.time}
                  x2={point.time}
                  yAxisId="left"
                  fill="rgba(59, 130, 246, 0.12)"
                />
              ) : null
            )}
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="wind"
              name="Wind (km/h)"
              stroke="#38bdf8"
              dot={false}
              strokeWidth={3}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="light"
              name="Light (%)"
              stroke="#f59e0b"
              dot={false}
              strokeWidth={3}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
