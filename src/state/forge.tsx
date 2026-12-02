import * as React from "react";
import { ipc, on } from "@/lib/ipc";
import type {
  Account,
  ActivityEvent,
  BootState,
  DetectedToken,
  Quest,
  RunnerProgress,
  Settings,
  Stats,
} from "@/lib/types";

type Connection = BootState["connection"];
type Page = "overview" | "quests" | "progress" | "activity" | "settings" | "about";

export type NoticeKind = "info" | "success" | "warn" | "error";

export interface Notice {
  id: number;
  kind: NoticeKind;
  text: string;
}

interface ForgeState {
  ready: boolean;
  error: string | null;
  page: Page;
  account: Account | null;
  quests: Quest[];
  stats: Stats;
  activity: ActivityEvent[];
  settings: Settings;
  connection: Connection;
  clientsFound: number;
  dbPath: string;
  busy: Record<string, boolean>;
  scanning: boolean;
  syncing: boolean;
  sessionSeconds: number;
  /** Sessions found by the last scan, newest first. */
  detected: DetectedToken[];
  /** True while the account chooser is open. */
  pickerOpen: boolean;
  /** True while the launch-time auto-detect is still running. */
  detecting: boolean;
  notices: Notice[];
}

const EMPTY_STATS: Stats = { orbsTotal: 0, questsCompleted: 0, sessionSeconds: 0, history: [] };

const EMPTY_SETTINGS: Settings = {
  autoEnroll: true,
  autoClaim: true,
  autoStart: false,
  desktopNotifications: false,
  videoIntervalSec: 5,
  playIntervalSec: 30,
  launchOnStartup: false,
  minimizeToTray: false,
};

const INITIAL: ForgeState = {
  ready: false,
  error: null,
  page: "overview",
  account: null,
  quests: [],
  stats: EMPTY_STATS,
  activity: [],
  settings: EMPTY_SETTINGS,
  connection: "disconnected",
  clientsFound: 0,
  dbPath: "",
  busy: {},
  scanning: false,
  syncing: false,
  sessionSeconds: 0,
  detected: [],
  pickerOpen: false,
  detecting: false,
  notices: [],
};

type Action =
  | { type: "boot"; payload: BootState }
  | { type: "error"; payload: string }
  | { type: "page"; payload: Page }
  | { type: "account"; payload: Account | null }
  | { type: "quests"; payload: Quest[] }
  | { type: "quest"; payload: Quest }
  | { type: "stats"; payload: Stats }
  | { type: "activity"; payload: ActivityEvent[] }
  | { type: "activity-add"; payload: ActivityEvent }
  | { type: "settings"; payload: Settings }
  | { type: "connection"; payload: Connection }
  | { type: "busy"; payload: { key: string; value: boolean } }
  | { type: "scanning"; payload: boolean }
  | { type: "syncing"; payload: boolean }
  | { type: "tick" }
  | { type: "notice"; payload: Notice }
  | { type: "notice-drop"; payload: number }
  | { type: "detected"; payload: DetectedToken[] }
  | { type: "picker"; payload: boolean }
  | { type: "detecting"; payload: boolean }
  | { type: "progress"; payload: RunnerProgress };

function upsertQuest(list: Quest[], quest: Quest) {
  const index = list.findIndex((q) => q.id === quest.id);
  if (index === -1) return [quest, ...list];
  const next = list.slice();
  next[index] = quest;
  return next;
}

function reducer(state: ForgeState, action: Action): ForgeState {
  switch (action.type) {
    case "boot":
      return {
        ...state,
        ready: true,
        error: null,
        account: action.payload.account,
        quests: action.payload.quests,
        stats: action.payload.stats,
        activity: action.payload.activity,
        settings: action.payload.settings,
        connection: action.payload.connection,
        clientsFound: action.payload.clientsFound,
        dbPath: action.payload.dbPath,
      };
    case "error":
      return { ...state, ready: true, error: action.payload };
    case "page":
      return { ...state, page: action.payload };
    case "account":
      return { ...state, account: action.payload, sessionSeconds: action.payload ? state.sessionSeconds : 0 };
    case "quests":
      return { ...state, quests: action.payload };
    case "quest":
      return { ...state, quests: upsertQuest(state.quests, action.payload) };
    case "stats":
      return { ...state, stats: action.payload };
    case "activity":
      return { ...state, activity: action.payload };
    case "activity-add":
      return { ...state, activity: [action.payload, ...state.activity].slice(0, 300) };
    case "settings":
      return { ...state, settings: action.payload };
    case "connection":
      return { ...state, connection: action.payload };
    case "busy":
      return { ...state, busy: { ...state.busy, [action.payload.key]: action.payload.value } };
    case "scanning":
      return { ...state, scanning: action.payload };
    case "syncing":
      return { ...state, syncing: action.payload };
    case "tick":
      return state.account
        ? { ...state, sessionSeconds: state.sessionSeconds + 1 }
        : state;
    case "notice":
      // Cap the stack so a burst of failures cannot cover the window.
      return { ...state, notices: [...state.notices, action.payload].slice(-4) };
    case "notice-drop":
      return { ...state, notices: state.notices.filter((n) => n.id !== action.payload) };
    case "detected":
      return { ...state, detected: action.payload };
    case "picker":
      return { ...state, pickerOpen: action.payload };
    case "detecting":
      return { ...state, detecting: action.payload };
    case "progress": {
      const p = action.payload;
      const quest = state.quests.find((q) => q.id === p.questId);
      if (!quest) return state;
      // RunnerProgress carries a 0..1 fraction; Quest.progress is credited
      // seconds. Multiplying by the target is what keeps the bar honest —
      // without it the card sat at whatever Discord reported on first load.
      const credited = p.progress * (quest.target || 1);
      const next: Quest = {
        ...quest,
        state: p.state,
        progress: Math.max(quest.progress, credited),
        note: p.text,
      };
      return { ...state, quests: upsertQuest(state.quests, next) };
    }
    default:
      return state;
  }
}

interface ForgeContext extends ForgeState {
  dispatch: React.Dispatch<Action>;
  notify: (kind: NoticeKind, text: string) => void;
  dismissNotice: (id: number) => void;
  openPicker: () => void;
  closePicker: () => void;
  connect: (tokenId: string) => Promise<void>;
  disconnect: () => Promise<void>;
  scan: () => Promise<Awaited<ReturnType<typeof ipc.scanTokens>>>;
  refresh: () => Promise<void>;
  runQuest: (id: string) => Promise<void>;
  stopQuest: (id: string) => Promise<void>;
  runAll: () => Promise<void>;
  stopAll: () => Promise<void>;
  claim: (id: string) => Promise<void>;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  clearActivity: () => Promise<void>;
}

const Ctx = React.createContext<ForgeContext | null>(null);

export function ForgeProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = React.useReducer(reducer, INITIAL);

  // Notice ids only need to be unique within a session, not across launches.
  const nextNotice = React.useRef(1);
  const timers = React.useRef<number[]>([]);

  React.useEffect(
    () => () => {
      for (const id of timers.current) window.clearTimeout(id);
      timers.current = [];
    },
    [],
  );

  const dismissNotice = React.useCallback((id: number) => {
    dispatch({ type: "notice-drop", payload: id });
  }, []);

  const notify = React.useCallback((kind: NoticeKind, text: string) => {
    const id = nextNotice.current++;
    dispatch({ type: "notice", payload: { id, kind, text } });
    // Errors stay until dismissed; everything else clears itself so the stack
    // cannot accumulate while the app is left running.
    if (kind !== "error") {
      timers.current.push(
        window.setTimeout(() => dispatch({ type: "notice-drop", payload: id }), 6000),
      );
    }
  }, []);

  React.useEffect(() => {
    let alive = true;
    ipc
      .boot()
      .then((boot) => alive && dispatch({ type: "boot", payload: boot }))
      .catch((err) => alive && dispatch({ type: "error", payload: String(err) }));
    return () => {
      alive = false;
    };
  }, []);

  // Live events from the Rust side. Registered once, torn down on unmount.
  React.useEffect(() => {
    const handles: Array<Promise<() => void>> = [
      on("orbforge://progress", (p) => dispatch({ type: "progress", payload: p })),
      on("orbforge://quest", (q) => dispatch({ type: "quest", payload: q })),
      on("orbforge://activity", (e) => dispatch({ type: "activity-add", payload: e })),
      on("orbforge://connection", (c) => dispatch({ type: "connection", payload: c.state })),
      on("orbforge://stats", (s) => dispatch({ type: "stats", payload: s })),
    ];
    return () => {
      for (const h of handles) h.then((off) => off()).catch(() => undefined);
    };
  }, []);

  React.useEffect(() => {
    if (!state.account) return;
    const id = window.setInterval(() => dispatch({ type: "tick" }), 1000);
    return () => window.clearInterval(id);
  }, [state.account]);

  const mark = React.useCallback(
    (key: string, value: boolean) => dispatch({ type: "busy", payload: { key, value } }),
    [],
  );

  const connect = React.useCallback(async (tokenId: string) => {
    mark("connect", true);
    try {
      const account = await ipc.connect(tokenId);
      dispatch({ type: "account", payload: account });
      dispatch({ type: "connection", payload: "connected" });
      dispatch({ type: "picker", payload: false });
      const [quests, stats, activity] = await Promise.all([
        ipc.fetchQuests(),
        ipc.stats(30),
        ipc.activity(120),
      ]);
      dispatch({ type: "quests", payload: quests });
      dispatch({ type: "stats", payload: stats });
      dispatch({ type: "activity", payload: activity });
    } catch (err) {
      dispatch({ type: "error", payload: String(err) });
      notify("error", `Could not link that session · ${String(err)}`);
    } finally {
      mark("connect", false);
    }
  }, [mark, notify]);

  const disconnect = React.useCallback(async () => {
    await ipc.disconnect();
    dispatch({ type: "account", payload: null });
    dispatch({ type: "quests", payload: [] });
    dispatch({ type: "connection", payload: "disconnected" });
  }, []);

  const scan = React.useCallback(async () => {
    dispatch({ type: "scanning", payload: true });
    try {
      const found = await ipc.scanTokens();
      dispatch({ type: "detected", payload: found });
      return found;
    } finally {
      dispatch({ type: "scanning", payload: false });
    }
  }, []);

  const refresh = React.useCallback(async () => {
    dispatch({ type: "syncing", payload: true });
    try {
      const quests = await ipc.fetchQuests();
      dispatch({ type: "quests", payload: quests });
      const stats = await ipc.stats(30);
      dispatch({ type: "stats", payload: stats });
      notify("success", `${quests.length} quest${quests.length === 1 ? "" : "s"} on the board.`);
    } catch (err) {
      dispatch({ type: "error", payload: String(err) });
      notify("error", `Refresh failed · ${String(err)}`);
    } finally {
      dispatch({ type: "syncing", payload: false });
    }
  }, [notify]);

  /**
   * Launch-time detection. One stored session links itself; several open the
   * chooser instead of guessing, because picking the wrong account would run
   * quests against the wrong profile.
   */
  const autoRan = React.useRef(false);
  React.useEffect(() => {
    if (!state.ready || autoRan.current) return;
    autoRan.current = true;
    if (state.account || state.clientsFound === 0) return;

    let alive = true;
    (async () => {
      dispatch({ type: "detecting", payload: true });
      try {
        const found = await ipc.scanTokens();
        if (!alive) return;
        dispatch({ type: "detected", payload: found });

        const usable = found.filter((token) => token.valid && token.account);
        if (usable.length === 1) {
          const only = usable[0].account!;
          await connect(usable[0].id);
          // Not gated on `alive`: connect() updates the account, which re-runs
          // this effect and flips `alive` off before the toast could fire.
          notify("success", `Connected as ${only.globalName ?? only.username}.`);
        } else if (usable.length > 1) {
          dispatch({ type: "picker", payload: true });
        } else {
          notify(
            "info",
            found.length === 0
              ? "No Discord session found. Open the Discord app once, then scan again."
              : "A stored session was found, but Discord rejected it. Log in to Discord again.",
          );
        }
      } catch (err) {
        if (alive) notify("error", `Session scan failed · ${String(err)}`);
      } finally {
        // Cleared unconditionally: linking an account re-runs this effect, which
        // flips `alive` off before the branch above can reset the flag, leaving
        // Settings stuck on "Scanning at launch…" forever.
        dispatch({ type: "detecting", payload: false });
      }
    })();

    return () => {
      alive = false;
    };
  }, [state.ready, state.account, state.clientsFound, connect, notify]);

  const runQuest = React.useCallback(async (id: string) => {
    mark(id, true);
    try {
      await ipc.startRunner(id, state.settings.autoClaim);
    } catch (err) {
      notify("error", `Runner did not start · ${String(err)}`);
    } finally {
      mark(id, false);
    }
  }, [mark, notify, state.settings.autoClaim]);

  const stopQuest = React.useCallback(async (id: string) => {
    await ipc.stopRunner(id);
  }, []);

  const runAll = React.useCallback(async () => {
    if (!state.account) {
      notify("warn", "Link a Discord account first — there is nothing to run against.");
      return;
    }
    mark("all", true);
    try {
      const started = await ipc.runAll(state.settings.autoClaim);
      if (started === 0) {
        const eligible = state.quests.filter(
          (q) =>
            ["open", "enrolled", "stopped", "queued"].includes(q.state) &&
            (q.kind === "video" || q.kind === "play"),
        ).length;
        notify(
          "warn",
          eligible === 0
            ? "Nothing to run. No video or play quests are waiting — activity and stream quests have to be done by hand in Discord."
            : `Nothing started. ${eligible} quest${eligible === 1 ? "" : "s"} look eligible but the runner refused — check the activity log.`,
        );
      } else {
        notify("success", `Started ${started} runner${started === 1 ? "" : "s"}.`);
      }
    } catch (err) {
      notify("error", `Run all failed · ${String(err)}`);
    } finally {
      mark("all", false);
    }
  }, [mark, notify, state.account, state.quests, state.settings.autoClaim]);

  const stopAll = React.useCallback(async () => {
    await ipc.stopAll();
  }, []);

  const claim = React.useCallback(async (id: string) => {
    mark(`claim:${id}`, true);
    try {
      const quest = await ipc.claim(id);
      dispatch({ type: "quest", payload: quest });
      const stats = await ipc.stats(30);
      dispatch({ type: "stats", payload: stats });
      notify("success", `Claimed ${quest.reward || `${quest.rewardOrbs} Orbs`}.`);
    } catch (err) {
      notify("error", `Claim refused · ${String(err)}`);
    } finally {
      mark(`claim:${id}`, false);
    }
  }, [mark, notify]);

  const saveSettings = React.useCallback(async (patch: Partial<Settings>) => {
    const next = { ...state.settings, ...patch };
    dispatch({ type: "settings", payload: next });
    const saved = await ipc.saveSettings(next);
    dispatch({ type: "settings", payload: saved });
  }, [state.settings]);

  const clearActivity = React.useCallback(async () => {
    await ipc.clearActivity();
    dispatch({ type: "activity", payload: [] });
  }, []);

  const value = React.useMemo<ForgeContext>(
    () => ({
      ...state,
      dispatch,
      notify,
      dismissNotice,
      openPicker: () => dispatch({ type: "picker", payload: true }),
      closePicker: () => dispatch({ type: "picker", payload: false }),
      connect,
      disconnect,
      scan,
      refresh,
      runQuest,
      stopQuest,
      runAll,
      stopAll,
      claim,
      saveSettings,
      clearActivity,
    }),
    [
      state,
      notify,
      dismissNotice,
      connect,
      disconnect,
      scan,
      refresh,
      runQuest,
      stopQuest,
      runAll,
      stopAll,
      claim,
      saveSettings,
      clearActivity,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useForge() {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error("useForge must be used inside ForgeProvider");
  return ctx;
}
