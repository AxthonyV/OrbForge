import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { KIND_META, STATE_META, clock, pct, shortDate, targetLabel } from "@/lib/format";
import type { Quest, QuestKind } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { OrbIcon, type OrbIconName } from "@/components/icons/OrbIcon";

const ICONS: Record<QuestKind, OrbIconName> = {
  video: "play_video",
  play: "active_quest",
  stream: "connection_status",
  activity: "leaderboard_rank",
  unknown: "info_about",
};

const BLURB: Record<QuestKind, string> = {
  video: "OrbForge watches the required video for you. No game client needed.",
  play: "OrbForge plays the game for the required time. Start the runner to begin.",
  stream: "Manual quest — stream this game on Discord, then claim it here.",
  activity: "Manual quest — launch the game and finish the objectives, then claim here.",
  unknown: "Discord did not describe this objective. Open it in Discord to check.",
};

interface QuestCardProps {
  quest: Quest;
  busy?: boolean;
  onDetails: (quest: Quest) => void;
}

export function QuestCard({ quest, busy, onDetails }: QuestCardProps) {
  const kind = KIND_META[quest.kind];
  const state = STATE_META[quest.state] ?? STATE_META.open;
  const percent = Math.round(pct(quest.progress, quest.target));
  const expires = shortDate(quest.expiresAt);
  const running = quest.state === "running";
  const completed = quest.state === "claimed";
  const manual = quest.kind === "activity" || quest.kind === "stream";

  return (
    <article
      className={cn(
        "group relative flex items-stretch gap-3 overflow-hidden rounded-lg border border-line/80 bg-[#0D1124] pl-0 pr-3 transition-all duration-200 hover:border-[#2b3360] hover:bg-[#10152B]",
        running && "border-primary/40",
      )}
    >
      {/* category rail */}
      <div
        className="w-[3px] shrink-0 rounded-r"
        style={{
          background: `linear-gradient(180deg, ${kind.accent} 0%, ${kind.accent}44 100%)`,
          boxShadow: `0 0 12px ${kind.glow}`,
        }}
      />

      <div
        className="my-3 grid h-[42px] w-[42px] shrink-0 place-items-center rounded-lg"
        style={{
          background: `radial-gradient(circle at 35% 30%, ${kind.accent}33, ${kind.accent}0F)`,
          boxShadow: `inset 0 0 0 1px ${kind.accent}33`,
        }}
      >
        <OrbIcon name={ICONS[quest.kind]} size={21} weight={1.5} style={{ color: kind.accent }} />
      </div>

      <div className="min-w-0 flex-1 py-2.5">
        <div className="flex items-start gap-2">
          <h3
            className={cn(
              "truncate text-[13.5px] font-semibold leading-tight text-ink",
              completed && "text-dim line-through decoration-muted/60",
            )}
          >
            {quest.name}
          </h3>
          <Badge color={state.color} background={state.bg} dot={running}>
            {state.label}
          </Badge>
          {manual && !completed && (
            <span className="shrink-0 rounded border border-gold/30 bg-gold/10 px-1.5 py-[1px] text-[9px] font-semibold uppercase tracking-[0.08em] text-gold">
              manual
            </span>
          )}
          {expires && (
            <span className="ml-auto flex shrink-0 items-center gap-1 text-[10.5px] text-muted">
              <OrbIcon name="calendar_expiry" size={11} weight={1.6} />
              until {expires}
            </span>
          )}
        </div>

        <p className="mt-0.5 truncate text-[11.5px] text-dim">{quest.note ?? BLURB[quest.kind]}</p>

        <div className="mt-2 flex items-center gap-2">
          <Progress
            value={percent}
            height={5}
            color={kind.accent}
            glow={kind.glow}
            striped={running}
            className="max-w-[360px] flex-1"
          />
          <span className="shrink-0 text-[10.5px] tabular-nums text-muted">
            {clock(quest.progress)} / {clock(quest.target)}
          </span>
          <span
            className="shrink-0 rounded-sm px-1 py-[1px] text-[9px] font-bold tabular-nums leading-[11px] text-white"
            style={{ backgroundColor: `${kind.accent}CC` }}
          >
            {percent}%
          </span>
        </div>
      </div>

      <div className="flex w-[186px] shrink-0 flex-col items-end justify-center gap-1.5 py-2.5">
        <div className="flex max-w-full items-center gap-1.5 text-[12.5px] font-semibold text-ink">
          <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-primary shadow-glow-sm">
            <OrbIcon name="reward_gem" size={12} weight={1.8} className="text-white" />
          </span>
          <span className="truncate" title={quest.reward || `${quest.rewardOrbs} Orbs`}>
            {quest.reward || `${quest.rewardOrbs} Orbs`}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-dim">
          <OrbIcon name="session_timer" size={12} weight={1.6} className="text-muted" />
          {targetLabel(quest.kind, quest.target)} required
        </div>
      </div>

      <div className="flex shrink-0 items-center pl-2">
        <button
          onClick={() => onDetails(quest)}
          disabled={busy}
          className="flex h-[34px] items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/[0.08] px-3 text-[12px] font-medium text-accent transition-all hover:border-primary/70 hover:bg-primary/20 hover:text-white disabled:opacity-50 focus-ring"
        >
          View Details
          <ArrowRight size={13} strokeWidth={2.2} />
        </button>
      </div>
    </article>
  );
}
