import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * OrbForge icon pack.
 *
 * Every glyph is the original 64×64 vector from the pack, drawn with
 * `currentColor` for the lavender body and a CSS custom property for the cyan
 * accent. That means one icon serves every state — idle, hover, active,
 * disabled — because the parent only has to set `color`, and the accent can be
 * recoloured per surface with `--orb-accent` without a second file.
 *
 * Stroke width is computed from the rendered size so the linework keeps the
 * same optical weight at 13 px and at 44 px instead of thinning out.
 */
export type OrbIconName =
  | "active_quest"
  | "activity_history"
  | "calendar_expiry"
  | "close_cancel"
  | "complete_check"
  | "connection_status"
  | "discord_link"
  | "filter"
  | "info_about"
  | "leaderboard_rank"
  | "menu_more"
  | "notification_bell"
  | "orb_currency"
  | "orbforge_planet"
  | "overview_dashboard"
  | "play_video"
  | "profile_user"
  | "progress_analytics"
  | "quest_board"
  | "refresh_sync"
  | "reward_gem"
  | "search"
  | "session_timer"
  | "settings_gear";

const ACCENT = "var(--orb-accent, #25D9F2)";

const ICONS: Record<OrbIconName, React.ReactNode> = {
  active_quest: (
    <>
      <circle cx="32" cy="32" r="22" />
      <path d="m21 32 7 7 15-16" stroke={ACCENT} />
    </>
  ),
  activity_history: (
    <path d="M12 19h9M12 32h9M12 45h9m10-26 5 5 10-11M31 32h21M31 45h16" />
  ),
  calendar_expiry: (
    <>
      <rect x="11" y="15" width="42" height="39" rx="6" />
      <path d="M21 9v12M43 9v12M11 27h42M22 37h7M36 37h7M22 45h7" stroke={ACCENT} />
    </>
  ),
  close_cancel: (
    <>
      <circle cx="32" cy="32" r="21" />
      <path d="m23 23 18 18m0-18L23 41" stroke={ACCENT} />
    </>
  ),
  complete_check: (
    <>
      <circle cx="32" cy="32" r="22" />
      <path d="m20 32 8 8 16-18" stroke={ACCENT} />
    </>
  ),
  connection_status: (
    <>
      <circle cx="32" cy="32" r="20" />
      <path d="M17 33h8l5-12 7 23 5-11h7" stroke={ACCENT} />
    </>
  ),
  discord_link: (
    <>
      <path
        d="M18 18c9-5 19-5 28 0l5 27c-7 6-14 8-19 8s-12-2-19-8l5-27zM23 25c6-3 16-3 22 0"
        stroke={ACCENT}
      />
      <circle cx="25" cy="37" r="2" fill={ACCENT} stroke="none" />
      <circle cx="39" cy="37" r="2" fill={ACCENT} stroke="none" />
    </>
  ),
  filter: <path d="M10 15h44L37 32v14l-10 5V32zM18 22h28" stroke={ACCENT} />,
  info_about: (
    <>
      <circle cx="32" cy="32" r="22" />
      <path d="M32 29v15" />
      <circle cx="32" cy="20" r="2" fill={ACCENT} stroke="none" />
    </>
  ),
  leaderboard_rank: (
    <path
      d="M13 50h38M18 50V33h10v17M27 50V19h10v31M36 50V27h10v23M32 8l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"
      stroke={ACCENT}
    />
  ),
  menu_more: (
    <>
      <circle cx="16" cy="32" r="3" fill={ACCENT} stroke="none" />
      <circle cx="32" cy="32" r="3" />
      <circle cx="48" cy="32" r="3" />
    </>
  ),
  notification_bell: (
    <path d="M17 43h30l-4-6V27a11 11 0 0 0-22 0v10zM27 50a5 5 0 0 0 10 0" />
  ),
  orb_currency: (
    <>
      <circle cx="32" cy="32" r="22" />
      <path d="M21 37 32 17l11 20-11 10zM21 37h22" stroke={ACCENT} />
    </>
  ),
  orbforge_planet: (
    <>
      <circle cx="32" cy="32" r="13" />
      <ellipse cx="32" cy="32" rx="27" ry="10" transform="rotate(-24 32 32)" />
      <circle cx="44" cy="20" r="3" fill={ACCENT} stroke="none" />
      <circle cx="20" cy="42" r="2" fill="#A875FF" stroke="none" />
    </>
  ),
  overview_dashboard: (
    <>
      <rect x="9" y="9" width="18" height="18" rx="4" />
      <rect x="37" y="9" width="18" height="18" rx="4" />
      <rect x="9" y="37" width="18" height="18" rx="4" />
      <rect x="37" y="37" width="18" height="18" rx="4" />
    </>
  ),
  play_video: (
    <>
      <rect x="9" y="11" width="46" height="42" rx="10" />
      <path d="m27 22 16 10-16 10z" fill={ACCENT} stroke={ACCENT} />
    </>
  ),
  profile_user: (
    <>
      <circle cx="32" cy="23" r="10" />
      <path d="M12 53c2-12 10-18 20-18s18 6 20 18z" />
    </>
  ),
  progress_analytics: <path d="M9 51 23 37l10 7 21-25M42 19h12v12" />,
  quest_board: (
    <>
      <rect x="14" y="9" width="36" height="46" rx="7" />
      <path d="M23 22h18M23 32h18M23 42h11" />
      <path d="m19 21 2 2 4-5" stroke={ACCENT} />
    </>
  ),
  refresh_sync: (
    <path
      d="M51 25A20 20 0 0 0 16 19l-5 6M11 14v11h11M13 39a20 20 0 0 0 35 6l5-6M53 50V39H42"
      stroke={ACCENT}
    />
  ),
  reward_gem: <path d="m18 19 14-8 14 8 7 14-21 21L11 33zM18 19l14 27 14-27M11 33h42" stroke={ACCENT} />,
  search: (
    <>
      <circle cx="28" cy="28" r="16" />
      <path d="m40 40 13 13" stroke={ACCENT} />
    </>
  ),
  session_timer: (
    <>
      <circle cx="32" cy="33" r="21" />
      <path d="M32 20v14l10 6M25 8h14" />
    </>
  ),
  settings_gear: (
    <>
      <circle cx="32" cy="32" r="18" />
      <circle cx="32" cy="32" r="7" stroke={ACCENT} />
      <path d="M32 7v7m0 36v7M7 32h7m36 0h7M14 14l5 5m26 26 5 5m0-36-5 5M19 45l-5 5" />
    </>
  ),
};

export interface OrbIconProps extends Omit<React.SVGProps<SVGSVGElement>, "name"> {
  name: OrbIconName;
  size?: number;
  /** Rendered line weight in CSS pixels. */
  weight?: number;
  /** Accessible label. Omit for decorative icons. */
  label?: string;
}

export function OrbIcon({ name, size = 18, weight = 1.7, label, className, style, ...rest }: OrbIconProps) {
  // 64-unit viewBox → px: keep the optical stroke constant at any size.
  const strokeWidth = Math.min(8, Math.max(2.2, (weight * 64) / size));

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={cn("shrink-0", className)}
      style={style}
      role={label ? "img" : undefined}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      {...rest}
    >
      {label ? <title>{label}</title> : null}
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ICONS[name]}
      </g>
    </svg>
  );
}
