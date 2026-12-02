import { cn } from "@/lib/utils";

/** The OrbForge mark: a sphere with two tilted orbital rings. Pure SVG, no asset load. */
export function OrbLogo({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="orb-core" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#E9D5FF" />
          <stop offset="42%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#5B21B6" />
        </radialGradient>
        <linearGradient id="orb-ring-a" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="55%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#782CFF" />
        </linearGradient>
        <linearGradient id="orb-ring-b" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#782CFF" />
          <stop offset="60%" stopColor="#C4B5FD" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="10.5" fill="url(#orb-core)" />
      <circle cx="20.5" cy="20.5" r="3.4" fill="#fff" opacity="0.35" />
      <ellipse
        cx="24"
        cy="24"
        rx="21"
        ry="8.2"
        transform="rotate(-24 24 24)"
        stroke="url(#orb-ring-a)"
        strokeWidth="2.1"
        opacity="0.95"
      />
      <ellipse
        cx="24"
        cy="24"
        rx="17"
        ry="6.2"
        transform="rotate(32 24 24)"
        stroke="url(#orb-ring-b)"
        strokeWidth="1.5"
        opacity="0.8"
      />
      <circle cx="40.5" cy="15.5" r="1.7" fill="#22D3EE" />
      <circle cx="7.5" cy="33" r="1.3" fill="#A78BFA" />
    </svg>
  );
}
