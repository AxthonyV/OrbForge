import { useForge } from "@/state/forge";
import { duration, pct, STATE_META, KIND_META, clock, compact } from "@/lib/format";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/badge";
import { OrbIcon, type OrbIconName } from "@/components/icons/OrbIcon";

export function ProgressPage() {
  const { quests, stats, sessionSeconds } = useForge();

  const active = quests.filter((q) =>
    ["running", "queued", "enrolled", "done", "open"].includes(q.state),
  );
  // Claimed quests are history worth showing here: the page is the per-quest
  // record, and an empty screen next to "22 completed" reads as broken.
  const claimed = quests.filter((q) => q.state === "claimed").slice(0, 40);

  // Claimed quests report no live progress, so a "credited seconds" total would
  // read zero next to 22 claims. The footer counts states, not time.

  const tiles: Array<{ icon: OrbIconName; label: string; value: string; color: string }> = [
    { icon: "orb_currency", label: "Orbs earned", value: String(stats.orbsTotal), color: "#A78BFA" },
    { icon: "complete_check", label: "Quests completed", value: String(stats.questsCompleted), color: "#34D399" },
    { icon: "session_timer", label: "Time recorded", value: duration(stats.sessionSeconds + sessionSeconds), color: "#22D3EE" },
    { icon: "active_quest", label: "In flight", value: String(quests.filter((q) => q.state === "running").length), color: "#FBBF24" },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-4">
      <PageHeader title="Progress" subtitle="Live credit per quest, straight from Discord" />

      <div className="grid shrink-0 grid-cols-2 gap-3 xl:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="panel flex items-center gap-3 px-4 py-3">
            <div
              className="grid h-9 w-9 place-items-center rounded-lg"
              style={{ background: `${tile.color}1F`, color: tile.color }}
            >
              <OrbIcon name={tile.icon} size={17} weight={1.6} />
            </div>
            <div className="min-w-0">
              <div className="truncate text-[17px] font-bold leading-tight text-ink">{tile.value}</div>
              <div className="truncate text-[10.5px] text-dim">{tile.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="panel flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="scroll-thin min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
          {active.length === 0 && claimed.length === 0 ? (
            <p className="px-1 py-6 text-center text-[11.5px] text-muted">
              Nothing tracked yet. Link an account and the board lands here.
            </p>
          ) : null}

          {active.length > 0 && (
            <section>
              <h3 className="px-1 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                In flight · {active.length}
              </h3>
              <div className="space-y-2">
                {active.map((quest) => {
                  const kind = KIND_META[quest.kind];
                  const percent = Math.round(pct(quest.progress, quest.target));
                  return (
                    <div key={quest.id} className="rounded-lg border border-line/70 bg-[#0D1124] p-3">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[12.5px] font-medium text-ink">{quest.name}</span>
                        <Badge color={kind.accent} background={`${kind.accent}1A`}>
                          {kind.label}
                        </Badge>
                        <span className="ml-auto shrink-0 font-mono text-[10.5px] text-dim">
                          {clock(quest.progress)} / {clock(quest.target)}
                        </span>
                        <span className="w-[34px] shrink-0 text-right font-mono text-[10.5px] font-semibold text-accent">
                          {percent}%
                        </span>
                      </div>
                      <Progress
                        value={percent}
                        className="mt-2"
                        color={kind.accent}
                        glow={kind.glow}
                        striped={quest.state === "running"}
                      />
                      <p className="mt-1.5 truncate text-[10.5px] text-muted">
                        {quest.note ?? STATE_META[quest.state]?.label ?? "waiting for the runner"}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {claimed.length > 0 && (
            <section>
              <h3 className="px-1 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                Claimed · {claimed.length}
              </h3>
              <div className="space-y-1.5">
                {claimed.map((quest) => {
                  const kind = KIND_META[quest.kind];
                  return (
                    <div
                      key={quest.id}
                      className="flex items-center gap-2 rounded-lg border border-line/60 bg-[#0B0F20] px-3 py-2"
                    >
                      <OrbIcon
                        name="complete_check"
                        size={13}
                        weight={1.8}
                        className="shrink-0 text-success"
                      />
                      <span className="min-w-0 truncate text-[12px] text-dim">{quest.name}</span>
                      <Badge color={kind.accent} background={`${kind.accent}14`}>
                        {kind.label}
                      </Badge>
                      <span className="ml-auto flex shrink-0 items-center gap-1 text-[11px] font-semibold text-accent">
                        {quest.rewardOrbs > 0 ? (
                          <>
                            <OrbIcon name="reward_gem" size={11} weight={1.8} />
                            {quest.rewardOrbs}
                          </>
                        ) : (
                          // Discord sends some quests with no orb value at all;
                          // a bare "0" reads as a bug rather than a missing field.
                          <span className="text-muted" title="Discord reported no orb value">
                            —
                          </span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <footer className="flex shrink-0 items-center gap-2 border-t border-line/70 px-3 py-2 text-[10.5px] text-muted">
          <span>{active.length} in flight</span>
          <span className="text-line">·</span>
          <span>{claimed.length} claimed</span>
          <span className="ml-auto">{compact(stats.orbsTotal)} orbs earned · tracked locally</span>
        </footer>
      </div>
    </div>
  );
}
