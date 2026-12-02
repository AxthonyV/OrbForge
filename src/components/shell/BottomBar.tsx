import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { OrbIcon } from "@/components/icons/OrbIcon";
import { ipc } from "@/lib/ipc";
import { useForge } from "@/state/forge";

export function BottomBar() {
  const {
    refresh,
    syncing,
    account,
    connection,
    settings,
    saveSettings,
    connect,
    scan,
    scanning,
    openPicker,
    notify,
  } = useForge();

  const statusCopy = !account
    ? "No account linked"
    : syncing
      ? "Syncing board…"
      : connection === "connected"
        ? "Synced just now"
        : connection === "rest"
          ? "REST mode · board up to date"
          : "Linking session…";

  /**
   * One stored session links straight away. Several open the chooser, because
   * guessing would run quests against whichever account Discord happened to
   * write last.
   */
  const connectFirst = async () => {
    try {
      const found = await scan();
      const usable = found.filter((t) => t.valid && t.account);
      if (usable.length === 0) {
        notify(
          "warn",
          found.length === 0
            ? "No Discord session found. Open the Discord app once, then try again."
            : "The stored session was rejected by Discord. Log in again in the app.",
        );
        return;
      }
      if (usable.length === 1) {
        await connect(usable[0].id);
        return;
      }
      openPicker();
    } catch (err) {
      notify("error", `Scan failed · ${String(err)}`);
    }
  };

  return (
    <footer className="flex h-[62px] shrink-0 items-center gap-3 border-t border-line/80 bg-[#0A0D1E] px-4">
      <Button variant="secondary" size="md" onClick={refresh} disabled={!account || syncing}>
        <OrbIcon name="refresh_sync" size={15} weight={1.6} className={cn(syncing && "animate-spin")} />
        Refresh
      </Button>

      {account ? (
        <Button variant="secondary" size="md" onClick={() => ipc.openDiscord()}>
          <OrbIcon name="discord_link" size={15} weight={1.6} />
          Open Discord
        </Button>
      ) : (
        <Button variant="primary" size="md" onClick={connectFirst} disabled={scanning}>
          <OrbIcon name="discord_link" size={15} weight={1.6} />
          {scanning ? "Scanning…" : "Connect account"}
        </Button>
      )}

      <div className="mx-auto flex items-center gap-2 text-[11.5px] text-dim">
        <OrbIcon name="orbforge_planet" size={15} weight={1.6} className="text-accent" />
        <span className="font-medium text-accent/90">Keep farming!</span>
        <span className="text-muted">·</span>
        <span>{statusCopy}</span>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="text-[11.5px] text-dim">Auto-run quests</span>
        <Switch
          checked={settings.autoStart}
          onChange={(next) => saveSettings({ autoStart: next })}
          label="Auto-run quests"
        />
      </div>
    </footer>
  );
}
