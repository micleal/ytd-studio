import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
} from "lucide-react";

import type { UpdateState } from "@ytd/shared";
import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@ytd/ui/components/dialog";
import { Progress } from "@ytd/ui/components/progress";

import { formatLastChecked, formatUpdateChannel } from "@/hooks/useUpdateState";
import { formatBytes } from "@/lib/utils";

interface UpdateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  update: UpdateState;
  activeDownloadCount: number;
  onCheck: () => Promise<UpdateState>;
  onDownload: () => Promise<UpdateState>;
  onInstall: () => Promise<void>;
}

export function UpdateDialog({
  open,
  onOpenChange,
  update,
  activeDownloadCount,
  onCheck,
  onDownload,
  onInstall,
}: UpdateDialogProps) {
  const lastChecked = formatLastChecked(update.lastCheckedAt);
  const progress = update.downloadProgress ?? 0;
  const bytesLabel =
    update.downloadedBytes !== null &&
    update.totalBytes !== null &&
    update.totalBytes > 0
      ? `${formatBytes(update.downloadedBytes)} / ${formatBytes(update.totalBytes)}`
      : null;

  const title =
    update.status === "downloaded"
      ? "Update ready to install"
      : update.status === "downloading"
        ? "Downloading update"
        : update.status === "available"
          ? "Update available"
          : update.status === "checking"
            ? "Checking for updates"
            : update.status === "error"
              ? "Update failed"
              : "You're up to date";

  const icon =
    update.status === "downloaded" ? (
      <CheckCircle2 className="size-4 text-emerald-500" />
    ) : update.status === "downloading" || update.status === "checking" ? (
      <RefreshCw className="text-primary size-4 animate-spin" />
    ) : update.status === "error" ? (
      <AlertTriangle className="text-destructive size-4" />
    ) : update.status === "available" ? (
      <ArrowDownToLine className="text-primary size-4" />
    ) : (
      <CheckCircle2 className="text-muted-foreground size-4" />
    );

  const handleRetry = () => {
    if (update.availableVersion !== null) {
      void onDownload();
    } else {
      void onCheck();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 pr-8">
            {icon}
            <DialogTitle>{title}</DialogTitle>
            <Badge variant="outline" className="ml-auto text-[10px]">
              {formatUpdateChannel(update.channel)}
            </Badge>
          </div>
          <DialogDescription>
            {update.availableVersion
              ? `v${update.currentVersion} → v${update.availableVersion}`
              : `Current version: v${update.currentVersion}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {update.status === "available" && (
            <p className="text-muted-foreground text-sm">
              A new version is available and will download in the background.
            </p>
          )}

          {update.status === "downloading" && (
            <div className="space-y-2">
              <Progress value={progress} className="h-2" />
              <div className="text-muted-foreground flex items-center justify-between text-xs tabular-nums">
                <span>{bytesLabel ?? "Downloading..."}</span>
                <span>{progress}%</span>
              </div>
              <p className="text-muted-foreground text-xs">
                You can close this dialog — the download continues in the
                background.
              </p>
            </div>
          )}

          {update.status === "downloaded" && (
            <div className="space-y-3">
              <p className="text-muted-foreground text-sm">
                v{update.availableVersion} has finished downloading and is ready
                to install. YTD Studio will restart to finish updating.
              </p>
              {activeDownloadCount > 0 && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-300"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {activeDownloadCount === 1
                      ? "1 active download will be interrupted if you restart now."
                      : `${activeDownloadCount} active downloads will be interrupted if you restart now.`}
                  </span>
                </div>
              )}
            </div>
          )}

          {update.status === "error" && (
            <div className="space-y-2">
              <p className="text-muted-foreground text-xs">
                {update.availableVersion
                  ? `Could not download v${update.availableVersion}.`
                  : "Could not check for updates."}
              </p>
              {update.error && (
                <pre className="bg-muted text-foreground max-h-32 overflow-auto rounded-md border p-2.5 font-mono text-[11px] break-all whitespace-pre-wrap select-text">
                  {update.error}
                </pre>
              )}
            </div>
          )}

          {update.status === "checking" && (
            <p className="text-muted-foreground text-sm">
              Contacting update server for the{" "}
              {formatUpdateChannel(update.channel).toLowerCase()} track...
            </p>
          )}

          {(update.status === "not-available" || update.status === "idle") && (
            <p className="text-muted-foreground text-sm">
              No newer version is available on the{" "}
              {formatUpdateChannel(update.channel).toLowerCase()} track.
            </p>
          )}

          {lastChecked && (
            <p className="text-muted-foreground text-[11px]">
              Last checked {lastChecked}
            </p>
          )}
        </div>

        <DialogFooter>
          {update.status === "downloaded" ? (
            <>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                Later
              </Button>
              <Button onClick={() => void onInstall()}>
                <RotateCcw className="mr-1.5 size-3.5" />
                Restart now
              </Button>
            </>
          ) : update.status === "available" ? (
            <>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button onClick={() => void onDownload()}>
                <ArrowDownToLine className="mr-1.5 size-3.5" />
                Download now
              </Button>
            </>
          ) : update.status === "error" ? (
            <>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button onClick={handleRetry}>
                <RefreshCw className="mr-1.5 size-3.5" />
                Retry
              </Button>
            </>
          ) : update.status === "not-available" || update.status === "idle" ? (
            <>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button variant="outline" onClick={() => void onCheck()}>
                <RefreshCw className="mr-1.5 size-3.5" />
                Check again
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface RestartConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  version: string | null;
  activeDownloadCount: number;
  onConfirm: () => void;
}

export function RestartConfirmDialog({
  open,
  onOpenChange,
  version,
  activeDownloadCount,
  onConfirm,
}: RestartConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <div className="flex items-center gap-2 pr-8">
            <AlertTriangle className="size-4 text-amber-500" />
            <DialogTitle>Restart with active downloads?</DialogTitle>
          </div>
          <DialogDescription>
            {version
              ? `Update v${version} is ready to install.`
              : "An update is ready to install."}
          </DialogDescription>
        </DialogHeader>
        <p className="text-muted-foreground text-sm">
          {activeDownloadCount === 1
            ? "1 active download will be interrupted if you restart now."
            : `${activeDownloadCount} active downloads will be interrupted if you restart now.`}
        </p>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Later
          </Button>
          <Button onClick={onConfirm}>
            <RotateCcw className="mr-1.5 size-3.5" />
            Restart now
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
