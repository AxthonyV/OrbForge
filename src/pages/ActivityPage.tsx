import * as React from "react";
import { ChevronRight, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { relative } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shell/PageHeader";
import { OrbIcon, type OrbIconName } from "@/components/icons/OrbIcon";
import { useForge } from "@/state/forge";

type Level = "all" | "info" | "success" | "warn" | "error";

const LEVEL_ICON: Record<Exclude<Level, "all">, { icon: OrbIconName; color: string }> = {
  info: { icon: "info_about", color: "#A78BFA" },
  success: { icon: "complete_check", color: "#34D399" },
  warn: { icon: "notification_bell", color: "#FBBF24" },
  error: { icon: "close_cancel", color: "#FF6F8A" },
};

export function ActivityPage() {
  const { activity, clearActivity } = useForge();
  const [level, setLevel] = React.useState<Level>("all");
  const [openId, setOpenId] = React.useState<number | null>(null);

  const visible = React.useMemo(
    () => (level === "all" ? activity : activity.filter((e) => e.level === level)),
    [activity, level],
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-4">
      <PageHeader
        title="Activity Log"
        subtitle={`${activity.length} events recorded`}
        action={
          <Button variant="secondary" size="sm" onClick={clearActivity} disabled={activity.length === 0}>
            <Trash2 size={13} />
            Clear
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {(["all", "info", "success", "warn", "error"] as Level[]).map((value) => (
          <button
            key={value}
            onClick={() => setLevel(value)}
            className={cn(
              "h-7 rounded-md border px-2.5 text-[11px] font-medium capitalize transition-colors focus-ring",
              level === value
                ? "border-primary/50 bg-primary/20 text-white"
                : "border-line bg-[#0D1124] text-dim hover:text-ink",
            )}
          >
            {value}
          </button>
        ))}
      </div>

      <div className="panel scroll-thin min-h-0 flex-1 overflow-y-auto">
        {visible.length === 0 ? (
          <p className="px-4 py-8 text-center text-[11.5px] text-muted">No events at this level.</p>
        ) : (
          <ul className="divide-y divide-line/60">
            {visible.map((event) => {
              const meta = LEVEL_ICON[event.level] ?? LEVEL_ICON.info;
              const expanded = openId === event.id;
              const hasDetail = Boolean(event.detail);
              return (
                <li key={event.id}>
                  <button
                    onClick={() => hasDetail && setOpenId(expanded ? null : event.id)}
                    className={cn(
                      "flex w-full items-center gap-2.5 px-3.5 py-2 text-left transition-colors",
                      hasDetail && "hover:bg-white/[0.03]",
                    )}
                  >
                    {hasDetail && (
                      <ChevronRight
                        size={12}
                        className={cn("shrink-0 text-muted transition-transform", expanded && "rotate-90")}
                      />
                    )}
                    {!hasDetail && <span className="w-3 shrink-0" />}
                    <span
                      className="grid h-[20px] w-[20px] shrink-0 place-items-center rounded-full"
                      style={{ background: `${meta.color}1F` }}
                    >
                      <OrbIcon name={meta.icon} size={13} weight={1.8} style={{ color: meta.color }} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12px] text-ink">{event.title}</span>
                    <span className="shrink-0 rounded bg-[#0D1124] px-1.5 py-[2px] font-mono text-[9.5px] uppercase tracking-wide text-muted">
                      {event.kind}
                    </span>
                    <span className="w-[64px] shrink-0 text-right text-[10.5px] tabular-nums text-muted">
                      {relative(event.ts)}
                    </span>
                  </button>
                  {expanded && event.detail && (
                    <pre className="mx-3.5 mb-2 overflow-x-auto rounded-md border border-line/70 bg-[#0B0F20] px-2.5 py-2 font-mono text-[10.5px] leading-relaxed text-dim">
                      {event.detail}
                    </pre>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
