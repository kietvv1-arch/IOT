export const toPercent = (value) => `${Math.round(Number(value || 0))}%`;

export const formatWind = (value) => `${Number(value || 0).toFixed(1)} km/h`;

export const formatRelativeTime = (isoString) => {
  if (!isoString) {
    return "No signal";
  }

  const seconds = Math.max(0, Math.round((Date.now() - new Date(isoString).getTime()) / 1000));

  if (seconds < 60) {
    return `${seconds}s ago`;
  }

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
};
