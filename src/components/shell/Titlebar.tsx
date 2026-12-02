import { Minus, Square, X } from "lucide-react";
import { OrbLogo } from "@/components/brand/OrbLogo";
import { closeWindow, minimizeWindow, toggleMaximizeWindow } from "@/lib/window";

export function Titlebar() {
  return (
    <header
      className="drag relative z-40 flex h-[40px] shrink-0 items-center justify-between border-b border-line/70 bg-[#0A0D1E]/95 pl-3 pr-0 backdrop-blur"
      data-tauri-drag-region
    >
      <div className="flex items-center gap-2.5" data-tauri-drag-region>
        <OrbLogo size={20} />
        <span className="text-[12.5px] font-semibold tracking-tight text-ink" data-tauri-drag-region>
          OrbForge
        </span>
      </div>

      <div className="no-drag flex h-full items-stretch">
        <button
          aria-label="Minimize"
          onClick={minimizeWindow}
          className="grid w-[46px] place-items-center text-dim transition-colors hover:bg-white/[0.06] hover:text-ink"
        >
          <Minus size={14} strokeWidth={2} />
        </button>
        <button
          aria-label="Maximize"
          onClick={toggleMaximizeWindow}
          className="grid w-[46px] place-items-center text-dim transition-colors hover:bg-white/[0.06] hover:text-ink"
        >
          <Square size={11} strokeWidth={2.2} />
        </button>
        <button
          aria-label="Close"
          onClick={closeWindow}
          className="grid w-[46px] place-items-center text-dim transition-colors hover:bg-[#E11D48] hover:text-white"
        >
          <X size={15} strokeWidth={2.2} />
        </button>
      </div>
    </header>
  );
}
