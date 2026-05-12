export default function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="glass-panel w-full max-w-md p-10 text-center">
        <div className="mx-auto mb-6 h-16 w-16 rounded-full border-4 border-cyan-400/20 border-t-cyan-300 animate-spin" />
        <div className="font-display text-2xl font-bold uppercase tracking-[0.18em] text-slate-900 dark:text-white">
          Loading Smart Tarp
        </div>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">Fetching current state and waiting for live socket telemetry.</p>
      </div>
    </div>
  );
}
