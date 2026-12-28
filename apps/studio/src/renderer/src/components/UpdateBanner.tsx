import { useEffect, useState } from "react";

import { ArrowDownToLine, RefreshCw, X } from "lucide-react";

import type { UpdateState } from "@ytd/shared";
import { Button } from "@ytd/ui/components/button";

export function UpdateBanner() {
  const [update, setUpdate] = useState<UpdateState | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void window.api.getUpdateState().then((initial) => {
      if (active) setUpdate(initial);
    });

    const unsubscribe = window.api.onUpdateStateChanged((next) => {
      setUpdate(next);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  if (!update) return null;

  const isVisibleStatus =
    update.status === "available" ||
    update.status === "downloading" ||
    update.status === "downloaded";

  if (!isVisibleStatus) return null;

  if (
    update.status === "available" &&
    update.availableVersion &&
    dismissedVersion === update.availableVersion
  ) {
    return null;
  }

  return (
    <div className="bg-primary/10 border-primary/20 flex shrink-0 items-center justify-between gap-3 border-b px-4 py-1.5 text-xs">
      <div className="flex min-w-0 items-center gap-2">
        {update.status === "downloading" ? (
          <RefreshCw className="text-primary h-3.5 w-3.5 shrink-0 animate-spin" />
        ) : (
          <ArrowDownToLine className="text-primary h-3.5 w-3.5 shrink-0" />
        )}
        <span className="truncate font-medium">
          {update.status === "available" &&
            `Update available: v${update.availableVersion}`}
          {update.status === "downloading" &&
            `Downloading update v${update.availableVersion}...${update.downloadProgress !== null ? ` ${update.downloadProgress}%` : ""}`}
          {update.status === "downloaded" &&
            `Update v${update.availableVersion} is ready to install`}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {update.status === "available" && (
          <>
            <Button
              size="sm"
              className="h-6 px-2.5 text-xs"
              onClick={() => void window.api.downloadUpdate()}
            >
              Download
            </Button>
            <button
              type="button"
              aria-label="Dismiss update notification"
              onClick={() => setDismissedVersion(update.availableVersion)}
              className="text-muted-foreground hover:text-foreground inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </>
        )}

        {update.status === "downloaded" && (
          <Button
            size="sm"
            className="h-6 px-2.5 text-xs"
            onClick={() => void window.api.installUpdate()}
          >
            Restart &amp; Install
          </Button>
        )}
      </div>
    </div>
  );
}
