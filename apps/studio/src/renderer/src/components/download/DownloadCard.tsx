import type { MouseEvent } from "react";
import { useCallback, useState } from "react";

import {
  FolderOpen,
  FilePenLine,
  Play,
  RotateCcw,
  Square,
  Terminal,
  Trash2,
  Film,
  Music,
  ChevronDownIcon,
  Globe,
} from "lucide-react";

import type { DownloadItem } from "@ytd/shared";
import {
  ButtonGroup,
  ButtonGroupSeparator,
  buttonVariants,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@ytd/ui";
import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";
import { Checkbox } from "@ytd/ui/components/checkbox";
import { Label } from "@ytd/ui/components/label";
import { Progress } from "@ytd/ui/components/progress";

import { DownloadLogTerminal } from "@/components/download/DownloadLogTerminal";

interface DownloadCardProps {
  item: DownloadItem;
  onCancel: (id: string) => void;
  onRetry: (item: DownloadItem) => void;
  onRemove: (id: string) => void;
  onToggleHidden: (id: string, hidden: boolean) => void;
}

export function DownloadCard({
  item,
  onCancel,
  onRetry,
  onRemove,
  onToggleHidden,
}: DownloadCardProps) {
  const [showLogs, setShowLogs] = useState(false);

  const isRunning =
    item.status === "downloading" || item.status === "post-processing";
  const isActive = item.status === "queued" || isRunning;

  const statusBadge = () => {
    switch (item.status) {
      case "queued":
        return <Badge variant="secondary">Queued</Badge>;
      case "downloading":
        return (
          <Badge variant="default">
            Downloading {item.progress.toFixed(1)}%
          </Badge>
        );
      case "post-processing":
        return <Badge variant="warning">Processing</Badge>;
      case "completed":
        return <Badge variant="success">Completed</Badge>;
      case "cancelled":
        return <Badge variant="secondary">Cancelled</Badge>;
      case "error":
        return <Badge variant="destructive">Failed</Badge>;
    }
  };

  const formatSummary =
    item.options.mode === "audio"
      ? `${item.options.audioFormat.toUpperCase()} Audio`
      : `${item.options.videoQuality === "best" ? "Best" : `${item.options.videoQuality}p`} ${item.options.videoFormat.toUpperCase()}`;

  const openPlayer = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (!item.filePath) return;
      void window.api.runPlayer(
        {
          filePath: item.filePath,
          title: item.title,
          uploader: item.uploader,
          thumbnail: item.thumbnail,
          mode: item.options.mode,
        },
        { newWindow: event.shiftKey },
      );
    },
    [
      item.filePath,
      item.options.mode,
      item.thumbnail,
      item.title,
      item.uploader,
    ],
  );

  return (
    <div
      className={`bg-card rounded-xl border p-4 transition-colors ${item.hidden ? "opacity-65" : ""}`}
    >
      <div className="flex items-start gap-3.5">
        <div className="bg-muted relative flex h-16 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg">
          {item.thumbnail ? (
            <img
              src={item.thumbnail}
              alt={item.title}
              className="h-full w-full object-cover"
            />
          ) : item.options.mode === "audio" ? (
            <Music className="text-muted-foreground h-6 w-6" />
          ) : (
            <Film className="text-muted-foreground h-6 w-6" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm leading-snug font-medium">
                {item.title}
              </p>
              <div className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                <span>{item.uploader}</span>
                <span>•</span>
                <span>{formatSummary}</span>
                {item.totalSize && (
                  <>
                    <span>•</span>
                    <span>{item.totalSize}</span>
                  </>
                )}
              </div>
            </div>
            <div className="shrink-0">{statusBadge()}</div>
          </div>

          {(isRunning || item.status === "completed") && (
            <div className="space-y-1">
              <Progress value={item.progress} className="h-1.5" />
              {isRunning && (
                <div className="text-muted-foreground flex items-center justify-between font-mono text-xs">
                  <span>{item.speed || "Starting..."}</span>
                  <span>{item.eta ? `ETA ${item.eta}` : ""}</span>
                </div>
              )}
            </div>
          )}

          {item.error && (
            <p className="text-destructive bg-destructive/10 rounded-md px-2.5 py-1.5 font-mono text-xs break-all">
              {item.error}
            </p>
          )}

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground h-7 px-2 text-xs"
                onClick={() => setShowLogs((prev) => !prev)}
              >
                <Terminal className="mr-1 h-3.5 w-3.5" />
                {showLogs ? "Hide Logs" : "Logs"}
              </Button>

              <div className="flex items-center gap-1.5">
                <Checkbox
                  id={`hide-download-${item.id}`}
                  checked={Boolean(item.hidden)}
                  onCheckedChange={(checked) =>
                    onToggleHidden(item.id, checked === true)
                  }
                />
                <Label
                  htmlFor={`hide-download-${item.id}`}
                  className="text-muted-foreground cursor-pointer text-xs font-normal select-none"
                >
                  Hide
                </Label>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <a
                href={item.url}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "h-7 px-2.5 text-xs",
                )}
                target="_blank"
              >
                <Globe />
              </a>

              {isActive && (
                <Button
                  variant="destructive"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => onCancel(item.id)}
                >
                  <Square className="size-3" />
                </Button>
              )}

              {item.status === "completed" && item.filePath && (
                <>
                  <ButtonGroup>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={openPlayer}
                    >
                      <Play className="size-3" />
                    </Button>
                    <ButtonGroupSeparator />
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={<Button variant="outline" size="sm" />}
                      >
                        <ChevronDownIcon />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuItem
                          onClick={() => {
                            if (item.filePath) {
                              void window.api.openPath(item.filePath);
                            }
                          }}
                        >
                          <Play className="size-3" /> MPC BE
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </ButtonGroup>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-xs"
                    aria-label="Edit metadata and subtitles"
                    title="Edit metadata and subtitles"
                    onClick={() => {
                      if (item.filePath)
                        void window.api.openMetadataEditor(item.filePath);
                    }}
                  >
                    <FilePenLine className="size-3" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-xs"
                    onClick={() => {
                      if (item.filePath) {
                        void window.api.showInFolder(item.filePath);
                      }
                    }}
                  >
                    <FolderOpen className="size-3" />
                  </Button>
                </>
              )}

              {item.status === "completed" && !item.filePath && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => void window.api.openPath(item.outputDir)}
                >
                  <FolderOpen className="mr-1 h-3 w-3" />=
                </Button>
              )}

              {(item.status === "error" || item.status === "cancelled") && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => onRetry(item)}
                >
                  <RotateCcw className="mr-1 h-3 w-3" />
                  Retry
                </Button>
              )}

              {!isActive && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive h-7 w-7"
                  onClick={() => onRemove(item.id)}
                  title="Remove from list"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {showLogs && (
        <div className="mt-3">
          <DownloadLogTerminal
            items={[{ title: item.title, logs: item.logs }]}
          />
        </div>
      )}
    </div>
  );
}
