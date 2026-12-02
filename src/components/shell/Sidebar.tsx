import { cn } from "@/lib/utils";
import { OrbLogo } from "@/components/brand/OrbLogo";
import { OrbIcon, type OrbIconName } from "@/components/icons/OrbIcon";
import { useForge } from "@/state/forge";

const NAV: ReadonlyArray<{ id: "overview" | "quests" | "progress" | "activity" | "settings" | "about"; label: string; icon: OrbIconName }> = [
  { id: "overview", label: "Overview", icon: "overview_dashboard" },
  { id: "quests", label: "Quest Board", icon: "quest_board" },
  { id: "progress", label: "Progress", icon: "progress_analytics" },
  { id: "activity", label: "Activity Log", icon: "activity_history" },
  { id: "settings", label: "Settings", icon: "settings_gear" },
  { id: "about", label: "About", icon: "info_about" },
];

const CONNECTION_COPY = {
  connected: { text: "Connected", color: "#34D399" },
  linking: { text: "Linking…", color: "#FBBF24" },
  rest: { text: "REST only", color: "#A78BFA" },
  disconnected: { text: "Disconnected", color: "#5A6187" },
} as const;

export function Sidebar() {
  const { page, dispatch, connection, account, openPicker, scan, notify } = useForge();
  const status = CONNECTION_COPY[connection];

  /**
   * Re-scans before opening the chooser so a session stored since launch shows
   * up without restarting the app.
   */
  const switchAccount = async () => {
    try {
      const found = await scan();
      if (found.length === 0) {
        notify("info", "No other Discord session found on this machine.");
        return;
      }
      openPicker();
    } catch (err) {
      notify("error", `Scan failed · ${String(err)}`);
    }
  };

  return (
    <aside className="flex w-[245px] shrink-0 flex-col border-r border-line/80 bg-[#0A0D1E]">
      <div className="flex flex-col items-center gap-1 pb-5 pt-7">
        <OrbLogo size={64} />
        <div className="mt-1 text-[19px] font-extrabold tracking-tight">
          <span className="text-ink">Orb</span>
          <span className="text-accent">Forge</span>
        </div>
        <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
          Track · Complete · Earn
        </div>
      </div>

      <nav className="flex flex-col gap-1 px-3" aria-label="Primary">
        {NAV.map((item) => {
          const active = page === item.id;
          return (
            <button
              key={item.id}
              onClick={() => dispatch({ type: "page", payload: item.id })}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex h-[42px] items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-all duration-150 focus-ring",
                active
                  ? "bg-gradient-to-r from-primary/35 to-primary/[0.08] text-white shadow-[inset_0_0_0_1px_rgba(167,139,250,0.22)]"
                  : "text-dim hover:bg-white/[0.04] hover:text-ink",
              )}
            >
              {active && (
                <span className="absolute left-0 top-1/2 h-5 w-[2.5px] -translate-y-1/2 rounded-r bg-accent shadow-[0_0_10px_#A78BFA]" />
              )}
              <OrbIcon
                name={item.icon}
                size={17}
                weight={1.55}
                className={cn(
                  "transition-colors",
                  active ? "text-accent" : "text-muted group-hover:text-dim",
                )}
              />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto px-3 pb-3">
        <div className="rounded-xl border border-line bg-[#0D1022] px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span
              className={cn("h-2 w-2 rounded-full", connection === "connected" && "animate-pulse-dot")}
              style={{ backgroundColor: status.color, boxShadow: `0 0 8px ${status.color}` }}
            />
            <span className="text-[11.5px] font-medium text-ink">
              Status: {status.text}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 pl-4 text-[10.5px] text-muted">
            <span className="min-w-0 flex-1 truncate">
              {account ? `@${account.username} · ready to farm` : "No account linked"}
            </span>
            {account && (
              <button
                onClick={switchAccount}
                title="Use a different stored session"
                className="shrink-0 rounded text-[10px] font-semibold text-accent/80 transition-colors hover:text-accent focus-ring"
              >
                switch
              </button>
            )}
          </div>
        </div>

        <p className="mt-2.5 text-center text-[9.5px] uppercase tracking-[0.16em] text-muted/70">
          MIT · every feature included
        </p>
      </div>
    </aside>
  );
}
