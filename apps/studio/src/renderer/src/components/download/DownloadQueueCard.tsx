import {
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Globe,
  Play,
  RotateCcw,
  Terminal,
} from "lucide-react";
import type { DownloadItem } from "@ytd/shared";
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
import { buttonVariants, cn } from "@ytd/ui";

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
  onRetry: (item: DownloadItem) => void;
  onRetryFailed: (items: DownloadItem[]) => void;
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
  onRetry,
  onRetryFailed,
}: DownloadQueueCardProps) {
  const allItemsHidden = batch.items.every((item) => item.hidden);
  if (allItemsHidden && !showHidden) return null;

  const currentIndex = batch.items.findIndex((item) =>
    isActiveDownloadStatus(item.status),
  );
  const progressValue = Math.round(
    batch.items.reduce(
      (total, item) =>
        total + (item.status === "completed" ? 100 : item.progress),
      0,
    ) / batch.items.length,
  );
  const resolvedCount = batch.items.filter(
    (item) =>
      item.status === "completed" ||
      item.status === "error" ||
      item.status === "cancelled",
  ).length;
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
              className="cursor-pointer select-none text-xs font-normal text-muted-foreground"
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
            if (item.hidden && !showHidden) return null;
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

            return (
              <div
                key={item.id}
                className="flex items-center gap-2 rounded-md border bg-muted/20 px-2 py-1.5"
              >
                <span className="w-6 shrink-0 text-center text-xs text-muted-foreground">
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
                  <div className="truncate text-xs text-muted-foreground">
                    {item.uploader}
                  </div>
                  {isActiveDownloadStatus(item.status) && (
                    <div className="mt-1 flex items-center gap-2">
                      <Progress value={item.progress} className="h-1 flex-1" />
                      {(item.status === "downloading" ||
                        item.status === "post-processing") && (
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {item.speed || "Starting..."}
                          {item.eta ? ` · ${item.eta}` : ""}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <Badge variant={statusVariant} className="shrink-0 text-[10px]">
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
                {item.status === "completed" && item.filePath && (
                  <>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      title="Play"
                      aria-label={`Play ${item.title}`}
                      onClick={() =>
                        void window.api.runPlayer({
                          filePath: item.filePath!,
                          title: item.title,
                          uploader: item.uploader,
                          thumbnail: item.thumbnail,
                          mode: item.options.mode,
                        })
                      }
                    >
                      <Play className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      title="Show in folder"
                      aria-label={`Show ${item.title} in folder`}
                      onClick={() =>
                        void window.api.showInFolder(item.filePath!)
                      }
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                    </Button>
                  </>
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
                    className="cursor-pointer select-none text-[10px] font-normal text-muted-foreground"
                  >
                    Hide
                  </Label>
                </div>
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
