/** Thin typed wrapper over the Tauri IPC bridge. */

import type {
  Account,
  ActivityEvent,
  BootState,
  DetectedToken,
  Quest,
  RunnerProgress,
  Settings,
  Stats,
} from "./types";

/**
 * The Tauri modules read `window.__TAURI_INTERNALS__` while they load, so they
 * are imported on first use rather than at module load: the window exists by
 * the time anything needs to call through them.
 */
const core = import("@tauri-apps/api/core");
const events = import("@tauri-apps/api/event");

async function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const api = await core;
  return api.invoke<T>(command, args);
}

export const ipc = {
  boot: () => invoke<BootState>("boot"),
  scanTokens: () => invoke<DetectedToken[]>("scan_tokens"),
  connect: (tokenId: string) => invoke<Account>("connect_account", { tokenId }),
  disconnect: () => invoke<void>("disconnect_account"),
  fetchQuests: () => invoke<Quest[]>("fetch_quests"),
  enroll: (questId: string) => invoke<Quest>("enroll_quest", { questId }),
  claim: (questId: string) => invoke<Quest>("claim_quest", { questId }),
  startRunner: (questId: string, claimAfter: boolean) =>
    invoke<void>("start_runner", { questId, claimAfter }),
  stopRunner: (questId: string) => invoke<void>("stop_runner", { questId }),
  stopAll: () => invoke<void>("stop_all_runners"),
  runAll: (claimAfter: boolean) => invoke<number>("run_all", { claimAfter }),
  stats: (days: number) => invoke<Stats>("stats", { days }),
  activity: (limit: number) => invoke<ActivityEvent[]>("activity", { limit }),
  getSettings: () => invoke<Settings>("get_settings"),
  saveSettings: (settings: Settings) => invoke<Settings>("save_settings", { settings }),
  clearActivity: () => invoke<void>("clear_activity"),
  openDiscord: () => invoke<void>("open_discord"),
  openQuest: (questId: string) => invoke<void>("open_quest", { questId }),
  openRepo: () => invoke<void>("open_repo"),
};

export interface EventMap {
  "orbforge://progress": RunnerProgress;
  "orbforge://quest": Quest;
  "orbforge://activity": ActivityEvent;
  "orbforge://connection": { state: BootState["connection"]; detail: string };
  "orbforge://stats": Stats;
}

export async function on<K extends keyof EventMap>(
  name: K,
  handler: (payload: EventMap[K]) => void,
): Promise<() => void> {
  const api = await events;
  return api.listen<EventMap[K]>(name, (event) => handler(event.payload));
}
