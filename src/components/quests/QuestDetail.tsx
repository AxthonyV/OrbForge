import * as React from "react";
import { ArrowUpRight, Square } from "lucide-react";
import { ipc } from "@/lib/ipc";
import { KIND_META, STATE_META, clock, pct, shortDate } from "@/lib/format";
import type { Quest, QuestKind } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { OrbIcon, type OrbIconName } from "@/components/icons/OrbIcon";
import { useForge } from "@/state/forge";

const KIND_ICON: Record<QuestKind, OrbIconName> = {
  video: "play_video",
  play: "active_quest",
  stream: "connection_status",
  activity: "leaderboard_rank",
  unknown: "info_about",
};

interface QuestDetailProps {
  quest: Quest | null;
  onClose: () => void;
}

export function QuestDetail({ quest, onClose }: QuestDetailProps) {
  const { runQuest, stopQuest, claim, busy, settings } = useForge();

  React.useEffect(() => {
    if (!quest) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [quest, onClose]);

  if (!quest) return null;

  const kind = KIND_META[quest.kind];
  const state = STATE_META[quest.state] ?? STATE_META.open;
  const percent = Math.round(pct(quest.progress, quest.target));
  const working = busy[quest.id] || quest.state === "running";
  const canClaim = quest.state === "done";
  const manual = quest.kind === "activity" || quest.kind === "stream" || quest.kind === "unknown";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#04060F]/80 p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${quest.name} details`}
    >
      <div
        className="panel-elevated max-h-[92vh] w-full max-w-[520px] animate-fade-up overflow-y-auto scroll-thin"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="h-[3px] w-full"
          style={{ background: `linear-gradient(90deg, ${kind.accent}, transparent)` }}
        />
        <header className="flex items-start gap-3 px-5 pb-3 pt-4">
          <div
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg"
            style={{
              background: `radial-gradient(circle at 35% 30%, ${kind.accent}33, ${kind.accent}0F)`,
              boxShadow: `inset 0 0 0 1px ${kind.accent}33`,
            }}
          >
            <OrbIcon name={KIND_ICON[quest.kind]} size={22} weight={1.5} style={{ color: kind.accent }} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[16px] font-semibold leading-tight text-ink">{quest.name}</h3>
            <p className="mt-0.5 truncate text-[11.5px] text-dim">
              {quest.app || "Unknown publisher"} · {kind.label}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors hover:bg-white/[0.06] hover:text-ink focus-ring"
          >
            <OrbIcon name="close_cancel" size={16} weight={1.6} />
          </button>
        </header>

        <div className="space-y-3 px-5 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge color={state.color} background={state.bg} dot>
              {state.label}
            </Badge>
            <Badge color={kind.accent} background={`${kind.accent}1A`}>
              {kind.label}
            </Badge>
            {quest.expiresAt && (
              <Badge color="#8C93B8" background="rgba(140,147,184,0.1)">
                until {shortDate(quest.expiresAt)}
              </Badge>
            )}
            {manual && quest.state !== "claimed" && (
              <Badge color="#FBBF24" background="rgba(251,191,36,0.12)">
                manual
              </Badge>
            )}
          </div>

          <div className="rounded-lg border border-line/80 bg-[#0D1124] p-3">
            <div className="flex items-center justify-between text-[11px] text-dim">
              <span>Progress</span>
              <span className="tabular-nums text-ink">
                {clock(quest.progress)} / {clock(quest.target)}
              </span>
            </div>
            <Progress
              value={percent}
              className="mt-2"
              color={kind.accent}
              glow={kind.glow}
              striped={quest.state === "running"}
            />
            <div className="mt-2 flex items-center justify-between text-[10.5px] text-muted">
              <span className="inline-flex items-center gap-1">
                <OrbIcon name="reward_gem" size={12} weight={1.7} />
                {quest.reward || `${quest.rewardOrbs} Orbs`}
              </span>
              <span className="inline-flex items-center gap-1">
                <OrbIcon name="session_timer" size={12} weight={1.7} />
                {quest.state === "running" ? "crediting now" : "ready"}
              </span>
            </div>
          </div>

          <HowTo quest={quest} settings={settings} />

          <dl className="grid grid-cols-2 gap-2 text-[11.5px]">
            <Row label="Quest ID" value={quest.id} mono />
            <Row label="Application" value={quest.appId ?? "—"} mono />
            <Row label="Task type" value={quest.rawType} mono />
            <Row label="Auto-claim" value={settings.autoClaim ? "Enabled" : "Manual"} />
          </dl>

          {quest.note && (
            <p className="rounded-md border border-line/70 bg-[#0B0F20] px-2.5 py-2 font-mono text-[10.5px] leading-relaxed text-dim">
              {quest.note}
            </p>
          )}
        </div>

        <footer className="flex flex-wrap items-center gap-2 border-t border-line/80 bg-[#0B0F20] px-5 py-3">
          {canClaim ? (
            <Button variant="primary" onClick={() => claim(quest.id)} disabled={busy[`claim:${quest.id}`]}>
              <OrbIcon name="reward_gem" size={14} weight={1.7} />
              Claim reward
            </Button>
          ) : working ? (
            <Button variant="danger" onClick={() => stopQuest(quest.id)}>
              <Square size={13} />
              Stop runner
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={() => runQuest(quest.id)}
              disabled={manual || quest.state === "claimed" || quest.state === "expired" || busy[quest.id]}
              title={manual ? "This quest cannot be automated — complete it in Discord" : undefined}
            >
              <OrbIcon name="play_video" size={14} weight={1.7} />
              {manual ? "Manual quest" : "Start runner"}
            </Button>
          )}

          <Button variant="ghost" onClick={() => ipc.openQuest(quest.id)}>
            Open in Discord
            <ArrowUpRight size={13} />
          </Button>
        </footer>
      </div>
    </div>
  );
}

/**
 * One quest, one recipe. Automatic quests get the cadence and the clock rule;
 * manual quests get the exact steps Discord expects a human to take, because
 * no runner can produce a game session or a desktop stream.
 */
function HowTo({ quest, settings }: { quest: Quest; settings: { videoIntervalSec: number; playIntervalSec: number } }) {
  const steps: string[] = (() => {
    switch (quest.kind) {
      case "video":
        return [
          `OrbForge enrolls the quest and posts watch progress every ${settings.videoIntervalSec}s.`,
          "Discord credits video time 1:1 against the clock, so the bar moves in real time.",
          "At the target, the reward is claimed automatically when auto-claim is on.",
        ];
      case "play":
        return [
          `OrbForge enrolls the quest and sends a heartbeat every ${settings.playIntervalSec}s naming the running game.`,
          "The game has to be installed and launchable — Discord only credits a real client session.",
          "If Discord reports a lower credit rate, the heartbeat cadence is slowed to match it.",
        ];
      case "stream":
        return [
          "No API can fake this one: Discord only credits a real desktop stream.",
          "Start a stream with Go Live for this game and keep it up for the required time.",
          "Then claim the reward here, or leave auto-claim on and refresh.",
        ];
      case "activity":
        return [
          "Launch the game and open this activity from Discord.",
          "Finish the objectives Discord lists for the activity.",
          "Then claim the reward here, or leave auto-claim on and refresh.",
        ];
      default:
        return [
          "Discord did not send the objective details for this quest.",
          "Open it in Discord to see exactly what it asks for.",
          "Come back and claim it here once it is done.",
        ];
    }
  })();

  return (
    <div className="rounded-lg border border-line/80 bg-[#0B0F20] p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
        <OrbIcon name="info_about" size={12} weight={1.7} />
        How this quest completes
      </div>
      <ol className="mt-1.5 space-y-1">
        {steps.map((step, index) => (
          <li key={step} className="flex gap-2 text-[11px] leading-relaxed text-dim">
            <span className="mt-[1px] grid h-[15px] w-[15px] shrink-0 place-items-center rounded-full bg-primary/20 text-[9px] font-bold text-accent">
              {index + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-md border border-line/60 bg-[#0B0F20] px-2.5 py-1.5">
      <dt className="text-[9.5px] uppercase tracking-[0.1em] text-muted">{label}</dt>
      <dd className={mono ? "truncate font-mono text-[10.5px] text-ink" : "truncate text-ink"}>
        {value}
      </dd>
    </div>
  );
}
