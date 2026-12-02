import * as React from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { compact, duration } from "@/lib/format";
import { OrbIcon } from "@/components/icons/OrbIcon";
import { useForge } from "@/state/forge";

const RANGES = [7, 14, 30] as const;
type Range = (typeof RANGES)[number];

export function StatsPanel({ className }: { className?: string }) {
  const { stats, sessionSeconds } = useForge();
  const [range, setRange] = React.useState<Range>(7);
  const [open, setOpen] = React.useState(false);

  const data = React.useMemo(() => {
    const slice = stats.history.slice(-range);
    return slice.map((p) => ({ ...p, label: p.day.slice(5) }));
  }, [stats.history, range]);

  const peak = data.reduce((acc, p) => Math.max(acc, p.orbs), 0);

  return (
    <section className={cn("panel flex min-h-0 flex-col overflow-hidden", className)}>
      <header className="flex items-center gap-2 px-4 pb-1 pt-3.5">
        <OrbIcon name="progress_analytics" size={16} weight={1.6} className="text-accent" />
        <h2 className="text-[13.5px] font-semibold text-ink">Statistics</h2>
        {peak > 0 && (
          <span className="ml-1 rounded-md border border-primary/30 bg-primary/10 px-1.5 py-[1px] text-[10px] font-semibold text-accent">
            peak {compact(peak)}
          </span>
        )}
        <div className="relative ml-auto">
          <button
            onClick={() => setOpen((v) => !v)}
            className="flex h-7 items-center gap-1.5 rounded-lg border border-line bg-[#0D1124] px-2.5 text-[11px] text-dim hover:text-ink focus-ring"
          >
            Last {range} days
            <ChevronDown size={12} className={cn("transition-transform", open && "rotate-180")} />
          </button>
          {open && (
            <div className="absolute right-0 top-8 z-30 w-[124px] overflow-hidden rounded-lg border border-line bg-elevated shadow-card">
              {RANGES.map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    setRange(r);
                    setOpen(false);
                  }}
                  className={cn(
                    "block w-full px-3 py-1.5 text-left text-[11.5px] hover:bg-white/[0.06]",
                    r === range ? "text-accent" : "text-dim",
                  )}
                >
                  Last {r} days
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="relative h-[132px] px-1 pt-1">
        {peak === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 px-4 text-center">
            <span className="text-[11.5px] font-medium text-dim">
              {stats.orbsTotal > 0 ? "No rewards in this window" : "No orbs recorded yet"}
            </span>
            <span className="text-[10.5px] leading-snug text-muted">
              {stats.orbsTotal > 0
                ? "Your all-time total is above. Widen the range or claim a quest."
                : "The chart fills in as quests credit rewards."}
            </span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 26, right: 12, left: 12, bottom: 0 }}>
              <defs>
                <linearGradient id="orbFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#782CFF" stopOpacity={0.55} />
                  <stop offset="100%" stopColor="#782CFF" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="label" hide />
              <YAxis hide domain={[0, "dataMax + 4"]} />
              <ChartTooltip
                cursor={{ stroke: "#A78BFA", strokeDasharray: "3 3", strokeOpacity: 0.4 }}
                contentStyle={{
                  background: "#171B35",
                  border: "1px solid #262D52",
                  borderRadius: 8,
                  fontSize: 11,
                  color: "#E8EAF6",
                  padding: "4px 8px",
                }}
                itemStyle={{ color: "#A78BFA" }}
                formatter={(value: number) => [`${value} orbs`, ""]}
                labelFormatter={(label: string) => label}
              />
              <Area
                type="monotone"
                dataKey="orbs"
                stroke="#A78BFA"
                strokeWidth={2}
                fill="url(#orbFill)"
                dot={{ r: 2.6, fill: "#C4B5FD", strokeWidth: 0 }}
                activeDot={{ r: 4.5, fill: "#fff", stroke: "#782CFF", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="mt-1 grid grid-cols-3 gap-2 px-3 pb-3">
        <MiniStat
          icon={<OrbIcon name="leaderboard_rank" size={15} weight={1.7} className="text-gold" />}
          value={String(stats.questsCompleted)}
          label="Quests done"
        />
        <MiniStat
          icon={<OrbIcon name="orb_currency" size={15} weight={1.7} className="text-accent" />}
          value={compact(stats.orbsTotal)}
          label="Orbs earned"
        />
        <MiniStat
          icon={<OrbIcon name="session_timer" size={15} weight={1.7} className="text-cyan" />}
          value={duration(stats.sessionSeconds + sessionSeconds)}
          label="Total time"
        />
      </div>
    </section>
  );
}

function MiniStat({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
}) {
  return (
    <div className="rounded-lg border border-line/70 bg-[#0D1124] px-1.5 py-2 text-center">
      <div className="flex justify-center">{icon}</div>
      <div className="mt-1 truncate text-[13px] font-bold leading-tight text-ink">{value}</div>
      <div className="truncate text-[9.5px] uppercase tracking-[0.06em] text-muted">{label}</div>
    </div>
  );
}

export function ActivityPanel({ className }: { className?: string }) {
  const { activity, dispatch } = useForge();
  const recent = activity.slice(0, 4);

  return (
    <section className={cn("panel flex min-h-0 flex-col overflow-hidden", className)}>
      <header className="flex items-center gap-2 px-4 pb-2 pt-3">
        <OrbIcon name="activity_history" size={15} weight={1.7} className="text-accent" />
        <h2 className="text-[13.5px] font-semibold text-ink">Recent activity</h2>
        <button
          onClick={() => dispatch({ type: "page", payload: "activity" })}
          className="ml-auto flex h-6 items-center gap-1 rounded-md border border-line bg-[#0D1124] px-2 text-[10.5px] text-dim hover:text-ink focus-ring"
        >
          View all
          <span aria-hidden="true">→</span>
        </button>
      </header>

      <div className="scroll-thin min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-3">
        {recent.length === 0 ? (
          <p className="px-1 py-3 text-[11.5px] text-muted">Nothing recorded yet.</p>
        ) : (
          recent.map((event) => (
            <div
              key={event.id}
              className="flex items-center gap-2 rounded-md px-1.5 py-1.5 hover:bg-white/[0.03]"
            >
              <EventDot level={event.level} />
              <span className="min-w-0 flex-1 truncate text-[11.5px] text-ink">{event.title}</span>
              <span className="shrink-0 text-[10px] text-muted">{relativeShort(event.ts)}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function EventDot({ level }: { level: string }) {
  const map: Record<string, { color: string; node: React.ReactNode }> = {
    success: {
      color: "#34D399",
      node: <OrbIcon name="complete_check" size={12} weight={1.8} className="text-success" />,
    },
    warn: {
      color: "#FBBF24",
      node: <OrbIcon name="notification_bell" size={12} weight={1.8} className="text-gold" />,
    },
    error: {
      color: "#FF6F8A",
      node: <OrbIcon name="close_cancel" size={12} weight={1.8} className="text-danger" />,
    },
    info: {
      color: "#A78BFA",
      node: <OrbIcon name="orb_currency" size={12} weight={1.8} className="text-accent" />,
    },
  };
  const entry = map[level] ?? map.info;
  return (
    <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full" style={{ background: `${entry.color}1F` }}>
      {entry.node}
    </span>
  );
}

function relativeShort(ts: number) {
  const delta = Math.max(0, Date.now() / 1000 - ts);
  if (delta < 60) return "just now";
  if (delta < 3600) return `${Math.round(delta / 60)} min`;
  if (delta < 86400) return `${Math.round(delta / 3600)} h`;
  return `${Math.round(delta / 86400)} d`;
}
