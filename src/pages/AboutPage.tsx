import { ExternalLink, Github, Heart } from "lucide-react";
import { ipc } from "@/lib/ipc";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shell/PageHeader";
import { OrbLogo } from "@/components/brand/OrbLogo";
import { OrbIcon } from "@/components/icons/OrbIcon";

const STACK = [
  { label: "Shell", value: "Tauri 2" },
  { label: "UI", value: "React 18 · TypeScript" },
  { label: "Styling", value: "Tailwind CSS" },
  { label: "Backend", value: "Rust · Tokio" },
  { label: "Storage", value: "SQLite" },
  { label: "Charts", value: "Recharts" },
];

export function AboutPage() {
  return (
    <div className="scroll-thin h-full overflow-y-auto p-4">
      <PageHeader title="About" subtitle="What this is, and what it is not" />

      <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="panel relative overflow-hidden p-5">
          <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-primary/20 blur-3xl" />
          <div className="flex items-center gap-3">
            <OrbLogo size={44} />
            <div>
              <div className="text-[18px] font-extrabold tracking-tight">
                <span className="text-ink">Orb</span>
                <span className="text-accent">Forge</span>
              </div>
              <div className="text-[10.5px] uppercase tracking-[0.18em] text-muted">
                Track · Complete · Earn
              </div>
            </div>
          </div>

          <p className="mt-3 text-[12px] leading-relaxed text-dim">
            OrbForge reads the quest board off the Discord account already logged in on this
            machine, enrolls the quests you are eligible for, drives progress through the same
            endpoints the desktop client uses, and claims the rewards. Every call is logged with
            its HTTP status so the board tells you what Discord accepted and what it refused.
          </p>

          <p className="mt-2.5 text-[12px] leading-relaxed text-dim">
            The quest logic runs in Rust, off the UI thread, one task per quest. The interface
            is a single reducer over events, so a runner that stalls or a request that gets
            rate-limited never freezes the window.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STACK.map((item) => (
              <div key={item.label} className="rounded-lg border border-line/70 bg-[#0D1124] px-2.5 py-1.5">
                <div className="text-[9.5px] uppercase tracking-[0.1em] text-muted">{item.label}</div>
                <div className="truncate text-[11.5px] text-ink">{item.value}</div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => ipc.openRepo()}>
              <Github size={13} />
              Source
              <ExternalLink size={11} className="text-muted" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => ipc.openDiscord()}>
              <ExternalLink size={12} />
              Discord
            </Button>
          </div>
        </section>

        <div className="space-y-3">
          <section className="panel p-4">
            <div className="flex items-center gap-2">
              <OrbIcon name="info_about" size={15} weight={1.6} className="text-success" />
              <h2 className="text-[13px] font-semibold text-ink">Privacy</h2>
            </div>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-dim">
              <li>· No account, no sign-up, no license server.</li>
              <li>· No telemetry and no analytics endpoints.</li>
              <li>· Tokens are decrypted locally through DPAPI.</li>
              <li>· Outbound traffic goes to Discord only.</li>
            </ul>
          </section>

          <section className="panel p-4">
            <div className="flex items-center gap-2">
              <OrbIcon name="filter" size={15} weight={1.6} className="text-accent" />
              <h2 className="text-[13px] font-semibold text-ink">Limits</h2>
            </div>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-dim">
              <li>· Activity quests need the game client running.</li>
              <li>· Stream quests only count a real desktop stream.</li>
              <li>· Discord can change endpoints at any time.</li>
              <li>· Uses your account — treat that as your own risk.</li>
            </ul>
          </section>

          <section className="panel p-4">
            <div className="flex items-center gap-2">
              <OrbIcon name="profile_user" size={15} weight={1.6} className="text-cyan" />
              <h2 className="text-[13px] font-semibold text-ink">Credits</h2>
            </div>
            <p className="mt-2 text-[11.5px] text-dim">
              Built and maintained by <span className="font-semibold text-ink">AxthonyV</span>.
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 text-[10.5px] text-muted">
              Open source. Free forever.
              <Heart size={10} className="text-danger" />
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
