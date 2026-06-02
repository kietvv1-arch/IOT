import { useState } from "react";
import { LockKeyhole, LogIn, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import { login } from "../services/api";
import InstallAppButton from "../components/InstallAppButton";

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("123");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setIsSubmitting(true);
      const auth = await login({ username, password });
      onLogin(auth);
      toast.success(`Logged in as ${auth.user.label}`);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to login");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="relative z-10 flex min-h-screen items-center justify-center px-4 py-8">
      <form onSubmit={handleSubmit} className="glass-panel w-full max-w-md p-6">
        <div className="mb-5 flex justify-end">
          <InstallAppButton />
        </div>
        <div className="mb-6">
          <div className="mb-2 text-xs uppercase tracking-[0.3em] text-cyan-300">Smart Tarp Access</div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-[0.12em] text-slate-900 dark:text-white">
            Login
          </h1>
        </div>

        <label className="mb-4 block">
          <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Username</span>
          <span className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/10 px-4 py-3">
            <UserRound className="h-5 w-5 text-cyan-300" />
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="w-full bg-transparent text-slate-900 outline-none placeholder:text-slate-500 dark:text-slate-100"
              autoComplete="username"
            />
          </span>
        </label>

        <label className="mb-6 block">
          <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Password</span>
          <span className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/10 px-4 py-3">
            <LockKeyhole className="h-5 w-5 text-cyan-300" />
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full bg-transparent text-slate-900 outline-none placeholder:text-slate-500 dark:text-slate-100"
              autoComplete="current-password"
            />
          </span>
        </label>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-300/40 bg-cyan-400/15 px-4 py-3 font-display text-lg font-semibold uppercase tracking-[0.14em] text-cyan-200 transition hover:border-cyan-200 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogIn className="h-5 w-5" />
          {isSubmitting ? "Checking" : "Login"}
        </button>
      </form>
    </main>
  );
}
