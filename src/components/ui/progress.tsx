import { cn } from "@/lib/utils";

interface ProgressProps {
  value: number;
  className?: string;
  color?: string;
  glow?: string;
  height?: number;
  striped?: boolean;
}

/** Track + fill. Value is 0–100. Width transitions so runner ticks look alive. */
export function Progress({
  value,
  className,
  color = "#782CFF",
  glow = "rgba(120,44,255,0.5)",
  height = 5,
  striped = false,
}: ProgressProps) {
  const width = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      className={cn("relative w-full overflow-hidden rounded-full bg-[#0d1124]", className)}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(width)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500 ease-out"
        style={{
          width: `${width}%`,
          backgroundImage: striped
            ? `repeating-linear-gradient(115deg, ${color} 0 6px, ${color}99 6px 12px)`
            : `linear-gradient(90deg, ${color}cc 0%, ${color} 100%)`,
          boxShadow: width > 0 ? `0 0 10px ${glow}` : "none",
        }}
      />
    </div>
  );
}
