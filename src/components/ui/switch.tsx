import { cn } from "@/lib/utils";

interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
}

export function Switch({ checked, onChange, disabled, label, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-[22px] w-[40px] shrink-0 rounded-full border transition-colors duration-200 focus-ring disabled:opacity-40",
        checked
          ? "border-primary/70 bg-primary/80 shadow-[0_0_14px_-2px_rgba(120,44,255,0.85)]"
          : "border-line bg-[#1a1f3d]",
        className,
      )}
    >
      <span
        className={cn(
          // left-2px + 16px knob + 18px travel = 36px inside a 38px content box,
          // so the knob lands 2px from each edge at both ends.
          "absolute left-[2px] top-[2px] h-[16px] w-[16px] rounded-full bg-white transition-transform duration-200",
          checked ? "translate-x-[18px]" : "translate-x-0",
        )}
      />
    </button>
  );
}
