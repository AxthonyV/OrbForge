import { ChevronDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { sessionLabel } from "@/lib/format";
import { OrbIcon, type OrbIconName } from "@/components/icons/OrbIcon";
import { useForge } from "@/state/forge";

function StatCard({
  icon,
  value,
  label,
  accent,
  trail,
}: {
  icon: OrbIconName;
  value: string;
  label: string;
  accent: string;
  trail: React.ReactNode;
}) {
  return (
    <div className="panel relative flex h-[74px] items-center gap-3 overflow-hidden px-4">
      <div
        className="pointer-events-none absolute -left-8 -top-8 h-24 w-24 rounded-full blur-2xl"
        style={{ background: accent, opacity: 0.16 }}
      />
      <div
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white"
        style={{
          background: `radial-gradient(circle at 35% 30%, ${accent}, ${accent}55)`,
          boxShadow: `0 0 20px -6px ${accent}`,
        }}
      >
        <OrbIcon name={icon} size={21} weight={1.55} />
      </div>
      <div className="min-w-0">
        <div className="truncate text-[19px] font-bold leading-tight text-ink">{value}</div>
        <div className="truncate text-[11px] text-dim">{label}</div>
      </div>
      <div className="ml-auto shrink-0 opacity-80">{trail}</div>
    </div>
  );
}

export function SummaryCards() {
  const { stats, quests, sessionSeconds, account, dispatch } = useForge();

  const active = quests.filter(
    (q) => q.state === "enrolled" || q.state === "running" || q.state === "queued" || q.state === "done",
  ).length;

  const display = account?.globalName || account?.username || "Not linked";

  return (
    <div className="grid shrink-0 grid-cols-2 gap-3 xl:grid-cols-4">
      <StatCard
        icon="orb_currency"
        value={String(stats.orbsTotal)}
        label="Orbs earned"
        accent="#782CFF"
        trail={
          <span className="text-right text-[9.5px] leading-tight text-muted">
            tracked
            <br />
            locally
          </span>
        }
      />
      <StatCard
        icon="active_quest"
        value={String(active)}
        label="Active quests"
        accent="#34D399"
        trail={<TrendingUp size={18} className="text-cyan" />}
      />
      <StatCard
        icon="session_timer"
        value={sessionLabel(sessionSeconds)}
        label="This session"
        accent="#22D3EE"
        trail={
          <span className="text-right text-[9.5px] leading-tight text-muted">
            total
            <br />
            {sessionLabel(stats.sessionSeconds + sessionSeconds)}
          </span>
        }
      />

      <button
        onClick={() => dispatch({ type: "page", payload: account ? "progress" : "settings" })}
        className={cn(
          "panel relative flex h-[74px] items-center gap-3 overflow-hidden px-4 text-left transition-colors hover:border-[#2b3360] focus-ring",
        )}
      >
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/20 blur-2xl" />
        <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-elevated">
          {account?.avatarUrl ? (
            <img src={account.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : account ? (
            <span className="text-[15px] font-bold text-accent">
              {display.slice(0, 1).toUpperCase()}
            </span>
          ) : (
            <OrbIcon name="profile_user" size={20} weight={1.6} className="text-accent" />
          )}
        </div>
        <div className="min-w-0">
          <div className="truncate text-[14px] font-semibold leading-tight text-ink">{display}</div>
          <div className="truncate text-[11px] text-dim">
            {account ? `@${account.username}` : "No account linked"}
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: account ? "#34D399" : "#5A6187",
                boxShadow: account ? "0 0 7px #34D399" : "none",
              }}
            />
            <span className="text-[10.5px] text-dim">{account ? "Online" : "Offline"}</span>
          </div>
        </div>
        <ChevronDown size={16} className="ml-auto shrink-0 text-muted" />
      </button>
    </div>
  );
}
