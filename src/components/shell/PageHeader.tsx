import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="flex shrink-0 items-end gap-3">
      <div>
        <h1 className="text-[20px] font-bold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[11.5px] text-dim">{subtitle}</p>}
      </div>
      {action && <div className={cn("ml-auto flex items-center gap-2")}>{action}</div>}
    </div>
  );
}
