import { Download, Share } from "lucide-react";
import toast from "react-hot-toast";
import useInstallPrompt from "../hooks/useInstallPrompt";

export default function InstallAppButton({ compact = false }) {
  const { canInstall, isIos, requestInstall } = useInstallPrompt();

  if (!canInstall) {
    return null;
  }

  const handleInstall = async () => {
    const result = await requestInstall();

    if (result.outcome === "ios-help") {
      toast("Tren Safari, chon Share roi Add to Home Screen.");
    }
  };

  const Icon = isIos ? Share : Download;

  return (
    <button
      type="button"
      onClick={handleInstall}
      className={`flex items-center justify-center gap-2 rounded-full border border-cyan-300/40 bg-cyan-400/15 text-cyan-200 transition hover:border-cyan-200 ${
        compact ? "p-3" : "px-4 py-2 text-sm"
      }`}
      aria-label="Cai Smart Tarp tren dien thoai"
      title="Cai Smart Tarp tren dien thoai"
    >
      <Icon className="h-4 w-4" />
      {compact ? null : <span>Cai app</span>}
    </button>
  );
}
