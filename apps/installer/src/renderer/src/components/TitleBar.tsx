import logo from "../../../../resources/icon.png";
import appConfig from "../../../../resources/app-config.json";
import { Minus, Square, X } from "lucide-react";

export function TitleBar({
  isMac,
  onMinimize,
  onClose,
}: {
  isMac?: boolean;
  onMinimize: () => void;
  onClose: () => void;
}) {
  return (
    <header className="app-drag relative z-30 flex h-9 shrink-0 items-center justify-between bg-background/95">
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex size-5 shrink-0 items-center justify-center rounded bg-primary/15">
          <img src={logo} />
        </div>
        <span className="truncate text-xs font-medium text-foreground">
          {appConfig.productName} Installer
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
              className="inline-flex h-full select-none w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={true}
              aria-label={"Maximize"}
              title={"Maximize"}
              className="inline-flex h-full disabled:text-gray-500/50 select-none w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Square className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="inline-flex h-full select-none w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-destructive hover:text-destructive-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </>
        )}
      </div>
    </header>
  );
}
