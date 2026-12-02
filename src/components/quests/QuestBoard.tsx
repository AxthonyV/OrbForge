import * as React from "react";
import { Play, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Quest } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { QuestCard } from "@/components/quests/QuestCard";
import { OrbIcon } from "@/components/icons/OrbIcon";
import { useForge } from "@/state/forge";

type Filter = "all" | "running" | "available" | "completed";

/**
 * A quest that is being worked on is still available — it stays in the list the
 * user started it from instead of vanishing into another tab.
 */
const AVAILABLE = ["open", "enrolled", "running", "queued", "done", "stopped"];
const IN_PROGRESS = ["running", "queued", "enrolled", "done"];

interface QuestBoardProps {
  onDetails: (quest: Quest) => void;
  limit?: number;
  className?: string;
}

export function QuestBoard({ onDetails, limit, className }: QuestBoardProps) {
  const { quests, refresh, syncing, account, runAll, stopAll, busy } = useForge();
  const [filter, setFilter] = React.useState<Filter>("all");
  const [query, setQuery] = React.useState("");

  // Without a linked account nothing can be run or claimed, so the counts must
  // agree with the empty state below instead of counting a stale cache.
  const board = React.useMemo(() => (account ? quests : []), [account, quests]);

  const counts = React.useMemo(
    () => ({
      all: board.length,
      running: board.filter((q) => IN_PROGRESS.includes(q.state)).length,
      available: board.filter((q) => AVAILABLE.includes(q.state)).length,
      completed: board.filter((q) => q.state === "claimed").length,
    }),
    [board],
  );

  const visible = React.useMemo(() => {
    const term = query.trim().toLowerCase();
    let list = board;
    if (filter === "running") list = list.filter((q) => IN_PROGRESS.includes(q.state));
    if (filter === "available") list = list.filter((q) => AVAILABLE.includes(q.state));
    if (filter === "completed") list = list.filter((q) => q.state === "claimed");
    if (term) {
      list = list.filter(
        (q) => q.name.toLowerCase().includes(term) || q.app.toLowerCase().includes(term),
      );
    }
    return limit ? list.slice(0, limit) : list;
  }, [board, filter, query, limit]);

  const anyRunning = board.some((q) => q.state === "running");

  return (
    <section className={cn("panel flex min-h-0 flex-col overflow-hidden", className)}>
      <header className="flex items-center gap-3 px-4 pb-3 pt-3.5">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary/20 text-accent">
          <OrbIcon name="quest_board" size={18} weight={1.6} />
        </div>
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold leading-tight text-ink">Quest Board</h2>
          <p className="text-[11px] text-dim">Complete quests and earn Orbs</p>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <div className="relative hidden md:block">
            <OrbIcon
              name="search"
              size={13}
              weight={1.6}
              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search quests…"
              className="h-8 w-[180px] rounded-lg border border-line bg-[#0D1124] pl-7 pr-2.5 text-[11.5px] text-ink placeholder:text-muted focus-ring"
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={refresh}
            disabled={!account || syncing}
            className="h-8"
          >
            <OrbIcon name="refresh_sync" size={14} weight={1.6} className={cn(syncing && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          items={[
            { value: "all", label: "All", count: counts.all },
            { value: "running", label: "In Progress", count: counts.running },
            { value: "available", label: "Available", count: counts.available },
            { value: "completed", label: "Completed", count: counts.completed },
          ]}
        />
        <div className="ml-auto flex items-center gap-2">
          {anyRunning ? (
            <Button variant="danger" size="sm" onClick={stopAll} className="h-8">
              <Square size={12} />
              Stop all
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={runAll}
              disabled={busy.all}
              className="h-8"
            >
              <Play size={12} />
              Run all quests
            </Button>
          )}
        </div>
      </div>

      <div className="scroll-thin min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-4">
        {!account ? (
          <EmptyState
            title="No account linked"
            body="OrbForge reads the session Discord already stored on this machine. Link it from Settings to load your board."
          />
        ) : visible.length === 0 ? (
          <EmptyState
            title={board.length === 0 ? "Board is empty" : "Nothing matches this filter"}
            body={
              board.length === 0
                ? "Hit Refresh to pull the current quest list from Discord."
                : "Try another category or clear the search box."
            }
          />
        ) : (
          visible.map((quest) => (
            <QuestCard
              key={quest.id}
              quest={quest}
              busy={busy[quest.id]}
              onDetails={onDetails}
            />
          ))
        )}
      </div>
    </section>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex h-full min-h-[160px] flex-col items-center justify-center rounded-lg border border-dashed border-line/80 px-6 text-center">
      <div className="grid h-10 w-10 place-items-center rounded-full bg-elevated text-muted">
        <OrbIcon name="quest_board" size={20} weight={1.6} />
      </div>
      <p className="mt-2.5 text-[12.5px] font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-[360px] text-[11.5px] leading-relaxed text-dim">{body}</p>
    </div>
  );
}
