import type { Quest } from "@/lib/types";
import { QuestBoard } from "@/components/quests/QuestBoard";
import { ActivityPanel } from "@/components/panels/StatsPanel";
import { useForge } from "@/state/forge";
import { PageHeader } from "@/components/shell/PageHeader";

export function QuestBoardPage({ onDetails }: { onDetails: (quest: Quest) => void }) {
  const { quests } = useForge();
  const claimed = quests.filter((q) => q.state === "claimed").length;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-4">
      <PageHeader
        title="Quest Board"
        subtitle={`${quests.length} quests tracked · ${claimed} claimed`}
      />
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] gap-3 xl:grid-cols-[minmax(0,7fr)_minmax(300px,3fr)]">
        <QuestBoard onDetails={onDetails} />
        <ActivityPanel className="hidden min-h-0 xl:flex" />
      </div>
    </div>
  );
}
