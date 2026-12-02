import type { Quest } from "@/lib/types";
import { Hero } from "@/components/shell/Hero";
import { SummaryCards } from "@/components/shell/SummaryCards";
import { QuestBoard } from "@/components/quests/QuestBoard";
import { ActivityPanel, StatsPanel } from "@/components/panels/StatsPanel";

export function Overview({ onDetails }: { onDetails: (quest: Quest) => void }) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-4">
      <Hero />
      <SummaryCards />
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] gap-3 xl:grid-cols-[minmax(0,7fr)_minmax(300px,3fr)]">
        <QuestBoard onDetails={onDetails} />
        <div className="flex min-h-0 flex-col gap-3">
          <StatsPanel />
          <ActivityPanel className="flex-1" />
        </div>
      </div>
    </div>
  );
}
