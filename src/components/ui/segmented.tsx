import { cn } from "@/lib/utils";

/** Segmented filter control. `items` are label/value pairs; value drives selection. */
interface SegmentedProps<T extends string> {
  items: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function Segmented<T extends string>({
  items,
  value,
  onChange,
  className,
}: SegmentedProps<T>) {
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)} role="tablist">
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "h-[30px] rounded-lg border px-3 text-[12px] font-medium transition-all duration-150 focus-ring",
              active
                ? "border-primary/50 bg-primary/25 text-white shadow-[0_0_16px_-6px_rgba(120,44,255,0.9)]"
                : "border-line bg-[#0e1226] text-dim hover:border-[#2b3360] hover:text-ink",
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span className={cn("ml-1.5 tabular-nums", active ? "text-white/70" : "text-muted")}>
                ({item.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
