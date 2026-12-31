import { useState } from "react";

import {
  AlertTriangle,
  ArrowDownToLine,
  RefreshCw,
  RotateCcw,
} from "lucide-react";

import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@ytd/ui/components/hover-card";
import { Progress } from "@ytd/ui/components/progress";

import { formatUpdateChannel, useUpdateState } from "@/hooks/useUpdateState";
import { formatBytes } from "@/lib/utils";

import { UpdateDialog } from "./UpdateDialog";

interface UpdateButtonProps {
  activeDownloadCount: number;
}

export function UpdateButton({ activeDownloadCount }: UpdateButtonProps) {
  const { update, checkForUpdates, downloadUpdate, installUpdate } =
    useUpdateState();
  const [dialogOpen, setDialogOpen] = useState(false);

  if (!update) return null;

  const isVisible =
    update.status === "available" ||
    update.status === "downloading" ||
    update.status === "downloaded" ||
    update.status === "error";

  if (!isVisible) return null;

  const progress = update.downloadProgress ?? 0;
  const bytesLabel =
    update.downloadedBytes !== null &&
    update.totalBytes !== null &&
    update.totalBytes > 0
      ? `${formatBytes(update.downloadedBytes)} / ${formatBytes(update.totalBytes)}`
      : null;

  return (
    <>
      <HoverCard>
        <HoverCardTrigger
          render={
            <Button
              type="button"
              size="sm"
              variant={update.status === "downloaded" ? "default" : "outline"}
              className={
                update.status === "error"
                  ? "border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  : undefined
              }
              onClick={() => setDialogOpen(true)}
            />
          }
        >
          {update.status === "downloading" && (
            <>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              <span className="tabular-nums">{progress}%</span>
            </>
          )}
          {update.status === "available" && (
            <>
              <ArrowDownToLine className="mr-1.5 h-3.5 w-3.5" />
              Update
            </>
          )}
          {update.status === "downloaded" && (
            <>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Restart
            </>
          )}
          {update.status === "error" && (
            <>
              <AlertTriangle className="mr-1.5 h-3.5 w-3.5" />
              Update
            </>
          )}
        </HoverCardTrigger>

        <HoverCardContent align="end" sideOffset={6} className="w-64 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium">
              {update.status === "downloaded" && "Ready to install"}
              {update.status === "downloading" && "Downloading update"}
              {update.status === "available" && "Update available"}
              {update.status === "error" && "Update failed"}
            </span>
            <Badge variant="outline" className="text-[10px]">
              {formatUpdateChannel(update.channel)}
            </Badge>
          </div>

          <p className="text-muted-foreground font-mono text-[11px]">
            {update.availableVersion
              ? `v${update.currentVersion} → v${update.availableVersion}`
              : `v${update.currentVersion}`}
          </p>

          {update.status === "downloading" && (
            <div className="space-y-1">
              <Progress value={progress} className="h-1.5" />
              <div className="text-muted-foreground flex justify-between text-[11px] tabular-nums">
                <span>{bytesLabel ?? "Downloading..."}</span>
                <span>{progress}%</span>
              </div>
            </div>
          )}

          {update.status === "available" && (
            <p className="text-muted-foreground text-[11px]">
              Downloading in the background. Click for details.
            </p>
          )}

          {update.status === "downloaded" && (
            <p className="text-muted-foreground text-[11px]">
              {activeDownloadCount > 0
                ? `${activeDownloadCount} active ${activeDownloadCount === 1 ? "download" : "downloads"} running. Click to restart.`
                : "Click to restart and install."}
            </p>
          )}

          {update.status === "error" && (
            <p className="text-destructive line-clamp-2 text-[11px]">
              {update.error ?? "Something went wrong while updating."}
            </p>
          )}
        </HoverCardContent>
      </HoverCard>

      <UpdateDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        update={update}
        activeDownloadCount={activeDownloadCount}
        onCheck={checkForUpdates}
        onDownload={downloadUpdate}
        onInstall={installUpdate}
      />
    </>
  );
}
