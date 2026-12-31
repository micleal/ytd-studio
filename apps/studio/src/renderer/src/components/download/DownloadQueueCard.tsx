import {
  ChevronDown,
  ChevronDownIcon,
  ChevronRight,
  FilePenLine,
  FolderOpen,
  Globe,
  Play,
  RotateCcw,
  Square,
  Terminal,
  Trash2,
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
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@ytd/ui/components/card";
import { Checkbox } from "@ytd/ui/components/checkbox";
import { Label } from "@ytd/ui/components/label";
import { Progress } from "@ytd/ui/components/progress";

import { DownloadLogTerminal } from "@/components/download/DownloadLogTerminal";

export type DownloadQueueBatch = {
  id: string;
  items: DownloadItem[];
  restored?: boolean;
};

const isActiveDownloadStatus = (status: DownloadItem["status"]) =>
  status === "queued" ||
  status === "downloading" ||
  status === "post-processing";

interface DownloadQueueCardProps {
  batch: DownloadQueueBatch;
  /** Título exibido: só mostra o número quando há mais de uma fila. */
  label: string;
  showHidden: boolean;
  logsExpanded: boolean;
  itemsCollapsed: boolean;
  onToggleLogs: (batchId: string) => void;
  onToggleItemsCollapsed: (batchId: string) => void;
  onToggleHidden: (id: string, hidden: boolean) => void;
  onCancel: (id: string) => void;
  onCancelBatch: (items: DownloadItem[]) => void;
  onRetry: (item: DownloadItem) => void;
  onRetryFailed: (items: DownloadItem[]) => void;
  onRemove: (id: string) => void;
  onRemoveBatch: (items: DownloadItem[]) => void;
}

export function DownloadQueueCard({
  batch,
  label,
  showHidden,
  logsExpanded,
  itemsCollapsed,
  onToggleLogs,
  onToggleItemsCollapsed,
  onToggleHidden,
  onCancel,
  onCancelBatch,
  onRetry,
  onRetryFailed,
  onRemove,
  onRemoveBatch,
}: DownloadQueueCardProps) {
  const allItemsHidden = batch.items.every((item) => item.hidden);
  if (allItemsHidden && !showHidden) return null;

  const currentIndex = batch.items.findIndex((item) =>
    isActiveDownloadStatus(item.status),
  );
  const progressValue = Math.round(
    batch.items.reduce(
      (total, item) =>
        total +
        (item.options.downloadPlaylist
          ? item.playlistEntries?.length
            ? item.playlistEntries.reduce((playlistTotal, _video, index) => {
                const playlistIndex = index + 1;
                const progress = item.playlistProgress?.find(
                  (entry) => entry.index === playlistIndex,
                );
                const filePath = item.playlistFiles?.some(
                  (file) => file.index === playlistIndex,
                );
                const isCurrent =
                  playlistIndex === (item.currentPlaylistIndex ?? 1);
                return (
                  playlistTotal +
                  (filePath || progress?.status === "completed"
                    ? 100
                    : (progress?.progress ?? (isCurrent ? item.progress : 0)))
                );
              }, 0) / item.playlistEntries.length
            : item.status === "completed"
              ? 100
              : item.progress
          : item.status === "completed"
            ? 100
            : item.progress),
      0,
    ) / batch.items.length,
  );
  const resolvedCount = batch.items.filter(
    (item) =>
      item.status === "completed" ||
      item.status === "error" ||
      item.status === "cancelled",
  ).length;
  const activeBatchItems = batch.items.filter((item) =>
    isActiveDownloadStatus(item.status),
  );
  const failedBatchItems = batch.items.filter(
    (item) => item.status === "error",
  );
  const paused = batch.restored && currentIndex >= 0;

  return (
    <Card>
      <CardHeader className="space-y-3 pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CardTitle className="text-sm">{label}</CardTitle>
            <Badge variant="secondary">
              {resolvedCount}/{batch.items.length} finished
            </Badge>
          </div>
          <Badge
            variant={
              paused ? "warning" : currentIndex >= 0 ? "default" : "success"
            }
          >
            {paused
              ? `Paused at item ${currentIndex + 1} of ${batch.items.length}`
              : currentIndex >= 0
                ? `Downloading ${currentIndex + 1} of ${batch.items.length}`
                : "Queue finished"}
          </Badge>
          {activeBatchItems.length > 0 && (
            <Button
              variant="destructive"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => onCancelBatch(activeBatchItems)}
            >
              <Square className="mr-1 h-3 w-3" />
              Stop all
            </Button>
          )}
          {failedBatchItems.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => onRetryFailed(failedBatchItems)}
            >
              <RotateCcw className="mr-1 h-3.5 w-3.5" />
              Retry failed ({failedBatchItems.length})
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => onToggleLogs(batch.id)}
          >
            <Terminal className="mr-1 h-3.5 w-3.5" />
            {logsExpanded ? "Hide logs" : "Logs"}
          </Button>
          {activeBatchItems.length === 0 && (
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-destructive h-7 w-7 shrink-0"
              aria-label={`Remove ${label}`}
              title="Remove queue from history"
              onClick={() => onRemoveBatch(batch.items)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
          <div className="flex shrink-0 items-center gap-1.5">
            <Checkbox
              id={`hide-all-queue-${batch.id}`}
              checked={allItemsHidden}
              onCheckedChange={(checked) => {
                const hidden = checked === true;
                for (const item of batch.items) {
                  if (Boolean(item.hidden) !== hidden) {
                    onToggleHidden(item.id, hidden);
                  }
                }
              }}
            />
            <Label
              htmlFor={`hide-all-queue-${batch.id}`}
              className="text-muted-foreground cursor-pointer text-xs font-normal select-none"
            >
              Hide all
            </Label>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            aria-label={
              itemsCollapsed ? "Show queue items" : "Collapse queue items"
            }
            title={itemsCollapsed ? "Show items" : "Collapse items"}
            onClick={() => onToggleItemsCollapsed(batch.id)}
          >
            {itemsCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        </div>
        <Progress value={progressValue} className="h-2" />
      </CardHeader>
      {!itemsCollapsed && (
        <CardContent className="space-y-2">
          {batch.items.map((item, index) => {
            if (!showHidden && item.hidden) return null;
            const statusLabel =
              paused &&
              (item.status === "downloading" ||
                item.status === "post-processing")
                ? `Paused at ${item.progress.toFixed(1)}%`
                : item.status === "downloading"
                  ? `Downloading ${item.progress.toFixed(1)}%`
                  : item.status === "post-processing"
                    ? "Processing"
                    : item.status === "completed"
                      ? "Completed"
                      : item.status === "error"
                        ? "Failed"
                        : item.status === "cancelled"
                          ? "Cancelled"
                          : "Queued";
            const statusVariant =
              paused &&
              (item.status === "downloading" ||
                item.status === "post-processing")
                ? "warning"
                : item.status === "completed"
                  ? "success"
                  : item.status === "error"
                    ? "destructive"
                    : item.status === "post-processing"
                      ? "warning"
                      : item.status === "downloading"
                        ? "default"
                        : "secondary";

            const rows =
              item.options.downloadPlaylist && item.playlistEntries?.length
                ? item.playlistEntries.map((video, playlistIndex) => {
                    const progress = item.playlistProgress?.find(
                      (entry) => entry.index === playlistIndex + 1,
                    );
                    const filePath = item.playlistFiles?.find(
                      (file) => file.index === playlistIndex + 1,
                    )?.path;
                    const isCurrent =
                      playlistIndex + 1 === (item.currentPlaylistIndex ?? 1);
                    return {
                      ...item,
                      id: `${item.id}:${video.id}`,
                      url: video.url,
                      title: video.title,
                      thumbnail: video.thumbnail,
                      uploader: video.uploader,
                      status:
                        progress?.status ??
                        (filePath
                          ? ("completed" as const)
                          : isCurrent
                            ? item.status
                            : ("queued" as const)),
                      progress:
                        progress?.progress ??
                        (filePath ? 100 : isCurrent ? item.progress : 0),
                      speed: isCurrent ? item.speed : (progress?.speed ?? ""),
                      eta: isCurrent ? item.eta : (progress?.eta ?? ""),
                      filePath: filePath ?? (isCurrent ? item.filePath : null),
                    };
                  })
                : [item];
            return (
              <div
                key={item.id}
                className="bg-muted/20 space-y-1 rounded-md border p-1.5"
              >
                <div className="flex items-center gap-2 px-1">
                  <span className="text-muted-foreground w-6 shrink-0 text-center text-xs">
                    {index + 1}
                  </span>
                  {item.thumbnail && (
                    <img
                      src={item.thumbnail}
                      alt=""
                      className="h-9 w-16 shrink-0 rounded object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {item.title}
                    </div>
                    <div className="text-muted-foreground truncate text-xs">
                      {item.uploader}
                    </div>
                    {isActiveDownloadStatus(item.status) && (
                      <div className="mt-1 flex items-center gap-2">
                        <Progress
                          value={item.progress}
                          className="h-1 flex-1"
                        />
                        {(item.status === "downloading" ||
                          item.status === "post-processing") && (
                          <span className="text-muted-foreground shrink-0 text-[10px]">
                            {item.speed || "Starting..."}
                            {item.eta ? ` · ${item.eta}` : ""}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <Badge
                    variant={statusVariant}
                    className="shrink-0 text-[10px]"
                  >
                    {item.status === "downloading" && !paused
                      ? `Downloading ${item.progress.toFixed(1)}%`
                      : statusLabel}
                  </Badge>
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
                  {isActiveDownloadStatus(item.status) && (
                    <Button
                      variant="destructive"
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      title="Stop"
                      aria-label={`Stop ${item.title}`}
                      onClick={() => onCancel(item.id)}
                    >
                      <Square className="h-3 w-3" />
                    </Button>
                  )}
                  {item.status === "completed" && item.filePath && (
                    <>
                      <ButtonGroup>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2.5 text-xs"
                          title="Play"
                          aria-label={`Play ${item.title}`}
                          onClick={() => {
                            if (item.filePath) {
                              void window.api.runPlayer({
                                filePath: item.filePath,
                                title: item.title,
                                uploader: item.uploader,
                                thumbnail: item.thumbnail,
                                mode: item.options.mode,
                              });
                            }
                          }}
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
                        size="icon"
                        className="h-7 w-7 shrink-0"
                        aria-label={`Edit metadata and subtitles for ${item.title}`}
                        title="Edit metadata and subtitles"
                        onClick={() => {
                          if (item.filePath) {
                            void window.api.openMetadataEditor(item.filePath);
                          }
                        }}
                      >
                        <FilePenLine className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7 shrink-0"
                        title="Show in folder"
                        aria-label={`Show ${item.title} in folder`}
                        onClick={() => {
                          if (item.filePath) {
                            void window.api.showInFolder(item.filePath);
                          }
                        }}
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                  {item.options.downloadPlaylist && (
                    <Badge variant="secondary" className="shrink-0 text-[10px]">
                      {rows.filter((row) => row.status === "completed").length}/
                      {rows.length} videos
                    </Badge>
                  )}
                  {item.status === "completed" && !item.filePath && (
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      title="Open folder"
                      aria-label={`Open folder for ${item.title}`}
                      onClick={() => void window.api.openPath(item.outputDir)}
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {(item.status === "error" || item.status === "cancelled") && (
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      title="Retry"
                      aria-label={`Retry ${item.title}`}
                      onClick={() => onRetry(item)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {!isActiveDownloadStatus(item.status) && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-destructive h-7 w-7 shrink-0"
                      onClick={() => onRemove(item.id)}
                      title="Remove from list"
                      aria-label={`Remove ${item.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <div className="flex shrink-0 items-center gap-1">
                    <Checkbox
                      id={`hide-queue-download-${item.id}`}
                      checked={Boolean(item.hidden)}
                      onCheckedChange={(checked) =>
                        onToggleHidden(item.id, checked === true)
                      }
                    />
                    <Label
                      htmlFor={`hide-queue-download-${item.id}`}
                      className="text-muted-foreground cursor-pointer text-[10px] font-normal select-none"
                    >
                      Hide
                    </Label>
                  </div>
                </div>
                {item.options.downloadPlaylist &&
                  rows.map((row, playlistIndex) => (
                    <div
                      key={row.id}
                      className="bg-background/50 flex items-center gap-2 rounded border px-2 py-1.5"
                    >
                      <span className="text-muted-foreground w-6 shrink-0 text-center text-xs">
                        {playlistIndex + 1}
                      </span>
                      {row.thumbnail && (
                        <img
                          src={row.thumbnail}
                          alt=""
                          className="h-9 w-16 shrink-0 rounded object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">
                          {row.title}
                        </div>
                        <div className="text-muted-foreground truncate text-xs">
                          {row.uploader}
                        </div>
                        {isActiveDownloadStatus(row.status) && (
                          <Progress value={row.progress} className="mt-1 h-1" />
                        )}
                      </div>
                      <Badge
                        variant={
                          row.status === "completed"
                            ? "success"
                            : row.status === "error"
                              ? "destructive"
                              : row.status === "downloading"
                                ? "default"
                                : "secondary"
                        }
                        className="shrink-0 text-[10px]"
                      >
                        {row.status === "downloading"
                          ? `Downloading ${row.progress.toFixed(1)}%`
                          : row.status === "completed"
                            ? "Completed"
                            : row.status === "error"
                              ? "Failed"
                              : row.status === "cancelled"
                                ? "Cancelled"
                                : "Queued"}
                      </Badge>
                      <a
                        href={row.url}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "h-7 px-2.5 text-xs",
                        )}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Open ${row.title}`}
                      >
                        <Globe />
                      </a>
                    </div>
                  ))}
              </div>
            );
          })}
        </CardContent>
      )}
      {logsExpanded && (
        <CardContent className="pt-0">
          <DownloadLogTerminal
            items={batch.items.map(({ title, logs }) => ({ title, logs }))}
          />
        </CardContent>
      )}
    </Card>
  );
}
