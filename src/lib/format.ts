import type { QuestKind } from "./types";

export function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

export function pct(value: number, target: number) {
  if (!target) return 0;
  return clamp(value / target) * 100;
}

/** "0h 12min", "2h 15m", "45s" — the shortest honest form. */
export function duration(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}min`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  if (h < 24) return rm ? `${h}h ${rm}m` : `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}

/** `m:ss` under an hour, `h:mm:ss` above it — precise enough for a ticker. */
export function clock(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${ss}`;
  return `${m}:${ss}`;
}

/** Session readout shaped like the hero card: "0h 12min". */
export function sessionLabel(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${m}min`;
}

export function compact(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

export function relative(ts: number) {
  const delta = Math.max(0, Date.now() / 1000 - ts);
  if (delta < 45) return "just now";
  if (delta < 3600) return `${Math.round(delta / 60)} min ago`;
  if (delta < 86400) return `${Math.round(delta / 3600)} h ago`;
  return `${Math.round(delta / 86400)} d ago`;
}

export function shortDate(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function targetLabel(kind: QuestKind, target: number) {
  if (!target) return "—";
  if (kind === "video") return `${Math.max(1, Math.round(target / 60))} min`;
  if (kind === "play") return target >= 120 ? `${Math.round(target / 60)} min` : `${Math.floor(target)}s`;
  return `${Math.floor(target)}s`;
}

export const KIND_META: Record<QuestKind, { label: string; accent: string; glow: string }> = {
  video: { label: "Video", accent: "#22D3EE", glow: "rgba(34,211,238,0.35)" },
  play: { label: "Play", accent: "#782CFF", glow: "rgba(120,44,255,0.4)" },
  stream: { label: "Stream", accent: "#A78BFA", glow: "rgba(167,139,250,0.35)" },
  activity: { label: "Activity", accent: "#FBBF24", glow: "rgba(251,191,36,0.32)" },
  unknown: { label: "Quest", accent: "#8C93B8", glow: "rgba(140,147,184,0.25)" },
};

export const STATE_META: Record<string, { label: string; color: string; bg: string }> = {
  open: { label: "Available", color: "#8C93B8", bg: "rgba(140,147,184,0.12)" },
  enrolled: { label: "Enrolled", color: "#22D3EE", bg: "rgba(34,211,238,0.12)" },
  queued: { label: "Queued", color: "#A78BFA", bg: "rgba(167,139,250,0.14)" },
  running: { label: "Running", color: "#34D399", bg: "rgba(52,211,153,0.14)" },
  done: { label: "Ready to claim", color: "#FBBF24", bg: "rgba(251,191,36,0.14)" },
  claimed: { label: "Completed", color: "#34D399", bg: "rgba(52,211,153,0.1)" },
  blocked: { label: "Blocked", color: "#FF6F8A", bg: "rgba(255,111,138,0.12)" },
  expired: { label: "Expired", color: "#5A6187", bg: "rgba(90,97,135,0.12)" },
  stopped: { label: "Stopped", color: "#8C93B8", bg: "rgba(140,147,184,0.12)" },
};
