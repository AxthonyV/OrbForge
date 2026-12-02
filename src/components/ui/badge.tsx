import * as React from "react";
import { cn } from "@/lib/utils";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  color?: string;
  background?: string;
  dot?: boolean;
}

export function Badge({
  className,
  color = "#8C93B8",
  background = "rgba(140,147,184,0.12)",
  dot = false,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-[3px] text-[10.5px] font-semibold uppercase tracking-[0.08em] leading-none",
        className,
      )}
      style={{ color, backgroundColor: background }}
      {...props}
    >
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}` }}
        />
      )}
      {children}
    </span>
  );
}
