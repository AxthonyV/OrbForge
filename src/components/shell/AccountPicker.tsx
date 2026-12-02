import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { OrbIcon } from "@/components/icons/OrbIcon";
import { useForge } from "@/state/forge";

/**
 * Shown when more than one Discord session is stored on the machine. Picking one
 * is the only thing this dialog does — the actual connect goes through the same
 * command the Settings page uses, so there is one code path, not two.
 */
export function AccountPicker() {
  const { pickerOpen, detected, connect, busy, closePicker, scan, scanning } = useForge();

  React.useEffect(() => {
    if (!pickerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePicker();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pickerOpen, closePicker]);

  if (!pickerOpen) return null;

  const valid = detected.filter((token) => token.valid && token.account);
  const rejected = detected.filter((token) => !token.valid || !token.account);

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-[#04060F]/80 p-6"
      onClick={closePicker}
      role="dialog"
      aria-modal="true"
      aria-label="Choose a Discord account"
    >
      <div
        className="panel-elevated w-full max-w-[440px] animate-fade-up overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start gap-3 border-b border-line/70 px-5 py-4">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/20 text-accent">
            <OrbIcon name="profile_user" size={18} weight={1.6} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-[14px] font-semibold leading-tight text-ink">Choose an account</h3>
            <p className="mt-0.5 text-[11px] leading-relaxed text-dim">
              {valid.length} usable session{valid.length === 1 ? "" : "s"} found on this machine.
            </p>
          </div>
          <button
            onClick={closePicker}
            aria-label="Close"
            className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors hover:bg-white/[0.06] hover:text-ink focus-ring"
          >
            <OrbIcon name="close_cancel" size={15} weight={1.6} />
          </button>
        </header>

        <div className="scroll-thin max-h-[52vh] space-y-2 overflow-y-auto px-5 py-4">
          {valid.map((token) => {
            const account = token.account!;
            const label = account.globalName ?? account.username;
            return (
              <button
                key={token.id}
                onClick={() => connect(token.id)}
                disabled={busy.connect}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg border border-line/80 bg-[#0D1124] px-3 py-2.5 text-left transition-colors",
                  "hover:border-primary/50 hover:bg-primary/[0.08] disabled:opacity-50 focus-ring",
                )}
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-elevated">
                  {account.avatarUrl ? (
                    <img src={account.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-[13px] font-bold text-accent">
                      {account.username.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold text-ink">{label}</span>
                  <span className="block truncate font-mono text-[10px] text-muted">
                    @{account.username} · {token.source}
                  </span>
                </span>
                {busy.connect ? (
                  <Loader2 size={14} className="shrink-0 animate-spin text-accent" />
                ) : (
                  <OrbIcon name="complete_check" size={15} weight={1.7} className="shrink-0 text-accent" />
                )}
              </button>
            );
          })}

          {rejected.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                Not usable
              </p>
              {rejected.map((token) => (
                <div
                  key={token.id}
                  className="flex items-center gap-2 rounded-md border border-line/60 bg-[#0B0F20] px-3 py-2"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-muted" />
                  <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-dim">
                    {token.masked}
                  </span>
                  <span className="shrink-0 text-[9.5px] text-muted">rejected by Discord</span>
                </div>
              ))}
            </div>
          )}

          {detected.length === 0 && (
            <p className="rounded-md border border-line/70 bg-[#0B0F20] px-3 py-3 text-[11px] leading-relaxed text-dim">
              No stored session found. Open the Discord desktop app once, then rescan.
            </p>
          )}
        </div>

        <footer className="flex items-center gap-2 border-t border-line/70 bg-[#0B0F20] px-5 py-3">
          <Button variant="secondary" size="sm" onClick={() => scan()} disabled={scanning}>
            {scanning ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <OrbIcon name="refresh_sync" size={13} weight={1.7} />
            )}
            Rescan
          </Button>
          <Button variant="ghost" size="sm" onClick={closePicker} className="ml-auto">
            Cancel
          </Button>
        </footer>
      </div>
    </div>
  );
}
