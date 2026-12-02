/** Shared types mirroring the Rust command surface. Keep in sync with src-tauri/src/model.rs. */

export type QuestState =
  | "open"
  | "enrolled"
  | "running"
  | "done"
  | "claimed"
  | "blocked"
  | "expired"
  | "queued"
  | "stopped";

export type QuestKind = "video" | "play" | "stream" | "activity" | "unknown";

export interface Quest {
  id: string;
  name: string;
  app: string;
  appId: string | null;
  rawType: string;
  kind: QuestKind;
  reward: string;
  rewardOrbs: number;
  target: number;
  progress: number;
  state: QuestState;
  expiresAt: string | null;
  enrolledAt: string | null;
  /** RFC 3339 claim instant, when Discord reports one. */
  claimedAt?: string | null;
  note: string | null;
}

export interface Account {
  id: string;
  username: string;
  globalName: string | null;
  avatarUrl: string | null;
  discriminator: string | null;
  tokenMasked: string;
}

export interface DetectedToken {
  id: string;
  masked: string;
  source: string;
  valid: boolean;
  account: Account | null;
}

export interface ActivityEvent {
  id: number;
  ts: number;
  level: "info" | "warn" | "error" | "success";
  kind: string;
  title: string;
  detail: string | null;
  questId: string | null;
}

export interface StatPoint {
  day: string;
  orbs: number;
  quests: number;
}

export interface Stats {
  orbsTotal: number;
  questsCompleted: number;
  sessionSeconds: number;
  history: StatPoint[];
}

export interface Settings {
  autoEnroll: boolean;
  autoClaim: boolean;
  autoStart: boolean;
  desktopNotifications: boolean;
  videoIntervalSec: number;
  playIntervalSec: number;
  launchOnStartup: boolean;
  minimizeToTray: boolean;
}

export interface BootState {
  account: Account | null;
  quests: Quest[];
  stats: Stats;
  activity: ActivityEvent[];
  settings: Settings;
  connection: "connected" | "disconnected" | "linking" | "rest";
  clientsFound: number;
  dbPath: string;
}

export interface RunnerProgress {
  questId: string;
  state: QuestState;
  /** Fraction of the target, 0..1 — not seconds. Multiply by `Quest.target`. */
  progress: number;
  text: string;
  etaSeconds: number | null;
}
