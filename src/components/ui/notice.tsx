import { cn } from "@/lib/utils";
import { OrbIcon, type OrbIconName } from "@/components/icons/OrbIcon";
import { useForge, type NoticeKind } from "@/state/forge";

/**
 * Transient feedback for actions that produce no visible result on their own —
 * "run all" with an empty board, a refresh that fails, a claim that is refused.
 *
 * Rendered above the bottom bar so it never covers the controls it is reporting
 * on, and never blocks a click: the stack is pointer-transparent except for the
 * dismiss buttons.
 */

const KIND: Record<NoticeKind, { icon: OrbIconName; color: string; border: string; bg: string }> = {
  info: { icon: "info_about", color: "#A78BFA", border: "border-accent/35", bg: "bg-[#141033]" },
  success: { icon: "complete_check", color: "#34D399", border: "border-success/35", bg: "bg-[#0C1F1A]" },
  warn: { icon: "notification_bell", color: "#FBBF24", border: "border-gold/35", bg: "bg-[#221A08]" },
  error: { icon: "close_cancel", color: "#FF6F8A", border: "border-danger/40", bg: "bg-[#22101A]" },
};

export function NoticeHost() {
  const { notices, dismissNotice } = useForge();

  if (notices.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-[76px] right-4 z-[60] flex w-[336px] flex-col gap-2">
      {notices.map((notice) => {
        const meta = KIND[notice.kind];
        return (
          <div
            key={notice.id}
            role="status"
            aria-live="polite"
            className={cn(
              "pointer-events-auto flex animate-fade-up items-start gap-2.5 rounded-lg border px-3 py-2.5 shadow-card backdrop-blur-sm",
              meta.border,
              meta.bg,
            )}
          >
            <span className="mt-[1px] shrink-0" style={{ color: meta.color }}>
              <OrbIcon name={meta.icon} size={15} weight={1.7} />
            </span>
            <p className="min-w-0 flex-1 text-[11.5px] leading-relaxed text-ink">{notice.text}</p>
            <button
              onClick={() => dismissNotice(notice.id)}
              aria-label="Dismiss"
              className="shrink-0 rounded text-muted transition-colors hover:text-ink focus-ring"
            >
              <OrbIcon name="close_cancel" size={13} weight={1.7} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
