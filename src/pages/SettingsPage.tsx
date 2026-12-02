import * as React from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DetectedToken } from "@/lib/types";
import { ipc } from "@/lib/ipc";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/shell/PageHeader";
import { OrbIcon } from "@/components/icons/OrbIcon";
import { useForge } from "@/state/forge";

export function SettingsPage() {
  const {
    settings,
    saveSettings,
    account,
    connect,
    disconnect,
    scan,
    scanning,
    clientsFound,
    dbPath,
    busy,
    openPicker,
    detected,
    detecting,
  } = useForge();

  const [found, setFound] = React.useState<DetectedToken[] | null>(null);
  const [scanError, setScanError] = React.useState<string | null>(null);

  const runScan = async () => {
    setScanError(null);
    try {
      setFound(await scan());
    } catch (err) {
      setScanError(String(err));
    }
  };

  /** Refresh the stored-session list, then open the chooser on the shared state. */
  const openSessions = async () => {
    try {
      setFound(await scan());
    } catch (err) {
      setScanError(String(err));
      return;
    }
    openPicker();
  };

  return (
    <div className="scroll-thin h-full overflow-y-auto p-4">
      <PageHeader title="Settings" subtitle="Account, runner behaviour and local data" />

      <div className="mt-3 grid grid-cols-1 items-start gap-3 xl:grid-cols-2">
        <div className="space-y-3">
          {/* Account */}
          <section className="panel p-4">
            <div className="flex items-center gap-2">
              <OrbIcon name="discord_link" size={15} weight={1.6} className="text-accent" />
              <h2 className="text-[13.5px] font-semibold text-ink">Discord account</h2>
            </div>

            {account ? (
              <div className="mt-3 flex items-center gap-3 rounded-lg border border-line/80 bg-[#0D1124] p-3">
                <div className="grid h-10 w-10 place-items-center overflow-hidden rounded-full border border-line bg-elevated">
                  {account.avatarUrl ? (
                    <img src={account.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-[14px] font-bold text-accent">
                      {account.username.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold text-ink">
                    {account.globalName ?? account.username}
                  </div>
                  <div className="truncate font-mono text-[10.5px] text-dim">{account.tokenMasked}</div>
                </div>
                <Button variant="danger" size="sm" onClick={disconnect}>
                  <OrbIcon name="close_cancel" size={13} weight={1.7} />
                  Unlink
                </Button>
              </div>
            ) : (
              <p className="mt-2 text-[11.5px] leading-relaxed text-dim">
                OrbForge never asks for a password. It reads the session Discord already stored
                on this machine and decrypts it with DPAPI, which only works under the Windows
                account that wrote it.
              </p>
            )}

            <div className="mt-3 flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={runScan} disabled={scanning}>
                {scanning ? <Loader2 size={13} className="animate-spin" /> : <OrbIcon name="refresh_sync" size={13} weight={1.7} />}
                Scan for sessions
              </Button>
              <span className="text-[10.5px] text-muted">
                {clientsFound} Discord install{clientsFound === 1 ? "" : "s"} detected
              </span>
            </div>

            {scanError && (
              <p className="mt-2 rounded-md border border-danger/30 bg-danger/10 px-2.5 py-1.5 text-[11px] text-danger">
                {scanError}
              </p>
            )}

            {found && (
              <div className="mt-3 space-y-1.5">
                {found.length === 0 && (
                  <p className="rounded-md border border-line/70 bg-[#0B0F20] px-2.5 py-2 text-[11px] text-dim">
                    No stored sessions found. Open the Discord desktop app once, then scan again.
                  </p>
                )}
                {found.map((token) => (
                  <div
                    key={token.id}
                    className="flex items-center gap-2 rounded-md border border-line/70 bg-[#0B0F20] px-2.5 py-2"
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 shrink-0 rounded-full",
                        token.valid ? "bg-success" : "bg-muted",
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-mono text-[10.5px] text-ink">{token.masked}</div>
                      <div className="truncate text-[10px] text-muted">
                        {token.source}
                        {token.account ? ` · ${token.account.username}` : " · unverified"}
                      </div>
                    </div>
                    <Button
                      variant={token.valid ? "outline" : "ghost"}
                      size="sm"
                      disabled={!token.valid || busy.connect}
                      onClick={() => connect(token.id)}
                    >
                      {busy.connect ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <OrbIcon name="complete_check" size={13} weight={1.7} />
                      )}
                      Use
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <p className="mt-3 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-muted">
              <OrbIcon name="info_about" size={12} weight={1.7} className="mt-[1px] shrink-0 text-success" />
              Tokens stay on this machine. The only outbound traffic is to Discord itself.
            </p>
          </section>

          {/* Intervals */}
          <section className="panel p-4">
            <h2 className="text-[13.5px] font-semibold text-ink">Tick intervals</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-dim">
              How often each runner reports progress. Lower is not always better — Discord
              credits video time at 1:1 against the clock.
            </p>
            <div className="mt-3 space-y-3">
              <NumberRow
                label="Video tick"
                unit="seconds"
                value={settings.videoIntervalSec}
                min={3}
                max={30}
                onChange={(v) => saveSettings({ videoIntervalSec: v })}
              />
              <NumberRow
                label="Play heartbeat"
                unit="seconds"
                value={settings.playIntervalSec}
                min={10}
                max={120}
                onChange={(v) => saveSettings({ playIntervalSec: v })}
              />
            </div>
          </section>

          {/* Session detection */}
          <section className="panel p-4">
            <div className="flex items-center gap-2">
              <OrbIcon name="profile_user" size={15} weight={1.6} className="text-cyan" />
              <h2 className="text-[13.5px] font-semibold text-ink">Session detection</h2>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-dim">
              OrbForge reads the session Discord already stores on this machine and links it at
              launch. With more than one session it asks instead of guessing.
            </p>

            <div className="mt-3 flex items-center gap-2 rounded-md border border-line/70 bg-[#0B0F20] px-3 py-2">
              <span
                className={cn(
                  "h-1.5 w-1.5 shrink-0 rounded-full",
                  detected.length > 0 ? "bg-success" : "bg-muted",
                )}
              />
              <span className="min-w-0 flex-1 truncate text-[11px] text-dim">
                {detecting
                  ? "Scanning at launch…"
                  : detected.length > 0
                    ? `${detected.filter((t) => t.valid).length} usable · ${detected.length} stored`
                    : `${clientsFound} Discord install${clientsFound === 1 ? "" : "s"} detected`}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={openSessions}
                disabled={scanning}
                title="Choose a stored session"
              >
                <OrbIcon name="refresh_sync" size={12} weight={1.7} />
                Sessions
              </Button>
            </div>
          </section>
        </div>

        <div className="space-y-3">
          {/* Runner */}
          <section className="panel p-4">
            <div className="flex items-center gap-2">
              <OrbIcon name="settings_gear" size={15} weight={1.6} className="text-cyan" />
              <h2 className="text-[13.5px] font-semibold text-ink">Runner behaviour</h2>
            </div>

            <div className="mt-3 divide-y divide-line/60">
              <ToggleRow
                title="Auto-enroll on connect"
                body="Enroll every eligible quest as soon as the board loads."
                checked={settings.autoEnroll}
                onChange={(v) => saveSettings({ autoEnroll: v })}
              />
              <ToggleRow
                title="Auto-claim rewards"
                body="Claim the reward the moment a quest reports completion."
                checked={settings.autoClaim}
                onChange={(v) => saveSettings({ autoClaim: v })}
              />
              <ToggleRow
                title="Auto-run quests"
                body="Start runners for new quests automatically. Off by default."
                checked={settings.autoStart}
                onChange={(v) => saveSettings({ autoStart: v })}
              />
              <ToggleRow
                title="Desktop notifications"
                body="Native toast when a quest completes or a runner fails."
                checked={settings.desktopNotifications}
                onChange={(v) => saveSettings({ desktopNotifications: v })}
              />
              <ToggleRow
                title="Launch on startup"
                body="Start OrbForge with Windows."
                checked={settings.launchOnStartup}
                onChange={(v) => saveSettings({ launchOnStartup: v })}
              />
              <ToggleRow
                title="Minimize to tray"
                body="Keep runners alive when the window closes."
                checked={settings.minimizeToTray}
                onChange={(v) => saveSettings({ minimizeToTray: v })}
              />
            </div>
          </section>

          {/* Local data */}
          <section className="panel p-4">
            <h2 className="text-[13.5px] font-semibold text-ink">Local data</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-dim">
              Quest history, sessions and the activity log live in a single SQLite file.
            </p>
            <pre className="mt-2 overflow-x-auto rounded-md border border-line/70 bg-[#0B0F20] px-2.5 py-2 font-mono text-[10px] text-dim">
              {dbPath || "resolving…"}
            </pre>
            <div className="mt-3 flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => ipc.openDiscord()}>
                <ExternalLink size={12} />
                Open Discord
              </Button>
              <Button variant="secondary" size="sm" onClick={() => ipc.openRepo()}>
                <ExternalLink size={12} />
                Project repository
              </Button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({
  title,
  body,
  checked,
  onChange,
}: {
  title: string;
  body: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-medium text-ink">{title}</div>
        <div className="text-[10.5px] leading-snug text-muted">{body}</div>
      </div>
      <Switch checked={checked} onChange={onChange} label={title} />
    </div>
  );
}

function NumberRow({
  label,
  unit,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex-1 text-[12px] text-ink">{label}</span>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, Math.round(next))));
        }}
        className="h-8 w-[74px] rounded-lg border border-line bg-[#0D1124] px-2 text-right text-[12px] tabular-nums text-ink focus-ring"
      />
      <span className="w-[54px] text-[10.5px] text-muted">{unit}</span>
    </div>
  );
}
