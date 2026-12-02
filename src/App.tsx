import * as React from "react";
import type { Quest } from "@/lib/types";
import { Titlebar } from "@/components/shell/Titlebar";
import { Sidebar } from "@/components/shell/Sidebar";
import { BottomBar } from "@/components/shell/BottomBar";
import { QuestDetail } from "@/components/quests/QuestDetail";
import { Overview } from "@/pages/Overview";
import { QuestBoardPage } from "@/pages/QuestBoardPage";
import { ProgressPage } from "@/pages/ProgressPage";
import { ActivityPage } from "@/pages/ActivityPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { AboutPage } from "@/pages/AboutPage";
import { ForgeProvider, useForge } from "@/state/forge";
import { OrbLogo } from "@/components/brand/OrbLogo";
import { NoticeHost } from "@/components/ui/notice";
import { AccountPicker } from "@/components/shell/AccountPicker";

function Workspace() {
  const { page, ready, error, dispatch } = useForge();
  const [detail, setDetail] = React.useState<Quest | null>(null);

  // Keep the open detail panel in sync with live runner updates.
  const { quests } = useForge();
  React.useEffect(() => {
    if (!detail) return;
    const fresh = quests.find((q) => q.id === detail.id);
    if (fresh && fresh !== detail) setDetail(fresh);
  }, [quests, detail]);

  if (!ready) {
    return (
      <div className="grid h-full place-items-center bg-bg">
        <div className="flex flex-col items-center gap-3">
          <OrbLogo size={52} className="animate-pulse" />
          <span className="text-[11.5px] uppercase tracking-[0.2em] text-muted">Booting OrbForge</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-bg">
      <Titlebar />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="flex min-w-0 flex-1 flex-col bg-[#080A18]">
          <div className="relative min-h-0 flex-1">
            {error && (
              <div className="mx-4 mt-3 flex items-start gap-2 rounded-lg border border-danger/35 bg-danger/10 px-3 py-2 text-[11.5px] text-danger">
                <span className="min-w-0 flex-1">{error}</span>
                <button
                  onClick={() => dispatch({ type: "error", payload: "" })}
                  aria-label="Dismiss"
                  className="shrink-0 rounded px-1 text-danger/70 hover:text-danger"
                >
                  ×
                </button>
              </div>
            )}
            {page === "overview" && <Overview onDetails={setDetail} />}
            {page === "quests" && <QuestBoardPage onDetails={setDetail} />}
            {page === "progress" && <ProgressPage />}
            {page === "activity" && <ActivityPage />}
            {page === "settings" && <SettingsPage />}
            {page === "about" && <AboutPage />}
          </div>
          <BottomBar />
        </main>
      </div>
      <QuestDetail quest={detail} onClose={() => setDetail(null)} />
      <AccountPicker />
      <NoticeHost />
    </div>
  );
}

export default function App() {
  return (
    <ForgeProvider>
      <Workspace />
    </ForgeProvider>
  );
}
