import logo from "../../../../resources/icon.png";
import { Minus, Square, X } from "lucide-react";

interface TitleBarProps {
  title: string;
  isMac?: boolean;
  onMinimize: () => void;
  onClose: () => void;
}

export function TitleBar({ title, isMac, onMinimize, onClose }: TitleBarProps) {
  return (
    <header className="app-drag relative z-30 flex h-9 shrink-0 items-center justify-between border-b border-border/60 bg-background/95 pl-3">
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex size-5 shrink-0 items-center justify-center rounded bg-primary/15 p-0.5">
          <img src={logo} alt="" className="size-4 object-contain" />
        </div>
        <span className="truncate text-xs font-medium text-foreground">
          {title}
        </span>
      </div>
      <div className="app-no-drag ml-2 flex h-full shrink-0 items-center">
        {!isMac && (
          <>
            <button
              type="button"
              onClick={onMinimize}
              aria-label="Minimize"
              title="Minimize"
              className="inline-flex h-full w-11 select-none items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Minus className="size-3.5" />
            </button>
            <button
              type="button"
              disabled
              aria-label="Maximize"
              title="Maximize"
              className="inline-flex h-full w-11 select-none items-center justify-center text-muted-foreground/40"
            >
              <Square className="size-3" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="inline-flex h-full w-11 select-none items-center justify-center text-muted-foreground transition-colors hover:bg-destructive hover:text-destructive-foreground"
            >
              <X className="size-4" />
            </button>
          </>
        )}
      </div>
    </header>
  );
}
