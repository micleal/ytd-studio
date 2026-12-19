import type { Dispatch, SetStateAction } from "react";
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  FolderOpen,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
} from "lucide-react";
import type { DownloadItem } from "@ytd/shared";
import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@ytd/ui/components/card";
import { Checkbox } from "@ytd/ui/components/checkbox";
import { Label } from "@ytd/ui/components/label";
import { Progress } from "@ytd/ui/components/progress";
import { Tabs, TabsList, TabsTrigger } from "@ytd/ui/components/tabs";
import { LogBox } from "@/components/LogBox";
import { DownloadCard } from "@/components/DownloadCard";

type DownloadTab = "all" | "downloading" | "completed" | "cancelled" | "error";
type DownloadQueueBatch = { id: string; items: DownloadItem[]; restored?: boolean };
type DownloadTabMeta = { emptyLabel: string };

const DOWNLOAD_TABS: ReadonlyArray<{ value: DownloadTab; label: string }> = [
  { value: "all", label: "All" },
  { value: "downloading", label: "Downloading" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "error", label: "Failed" },
];

interface DownloadsSectionProps {
  downloads: DownloadItem[];
  visibleDownloads: DownloadItem[];
  visibleDownloadBatches: DownloadQueueBatch[];
  individualFilteredDownloads: DownloadItem[];
  tabCounts: Record<DownloadTab, number>;
  downloadTab: DownloadTab;
  setDownloadTab: (tab: DownloadTab) => void;
  activeTabMeta: DownloadTabMeta;
  hiddenCount: number;
  showHidden: boolean;
  setShowHidden: Dispatch<SetStateAction<boolean>>;
  hasFinished: boolean;
  handleClearCompleted: () => void;
  expandedBatchLogs: Set<string>;
  setExpandedBatchLogs: Dispatch<SetStateAction<Set<string>>>;
  collapsedBatchItems: Set<string>;
  setCollapsedBatchItems: Dispatch<SetStateAction<Set<string>>>;
  handleToggleHidden: (id: string, hidden: boolean) => void;
  handleCancel: (id: string) => void;
  handleRetry: (item: DownloadItem) => void;
  handleRetryFailed: (items: DownloadItem[]) => void;
  handleRemove: (id: string) => void;
}

export function DownloadsSection({
  downloads,
  visibleDownloads,
  visibleDownloadBatches,
  individualFilteredDownloads,
  tabCounts,
  downloadTab,
  setDownloadTab,
  activeTabMeta,
  hiddenCount,
  showHidden,
  setShowHidden,
  hasFinished,
  handleClearCompleted,
  expandedBatchLogs,
  setExpandedBatchLogs,
  collapsedBatchItems,
  setCollapsedBatchItems,
  handleToggleHidden,
  handleCancel,
  handleRetry,
  handleRetryFailed,
  handleRemove,
}: DownloadsSectionProps) {
  const isActiveDownloadStatus = (status: DownloadItem["status"]) =>
    status === "queued" || status === "downloading" || status === "post-processing";
  const failedDownloads = downloads.filter((item) => item.status === "error");

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">Downloads</h2>
          <Badge variant="secondary">{visibleDownloads.length}</Badge>
        </div>
        <div className="flex items-center gap-2">
          {hiddenCount > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setShowHidden((prev) => !prev)}>
              {showHidden ? (
                <>
                  <EyeOff className="h-3.5 w-3.5 mr-1.5" />
                  Hide hidden ({hiddenCount})
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 mr-1.5" />
                  Show hidden ({hiddenCount})
                </>
              )}
            </Button>
          )}
          {failedDownloads.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => handleRetryFailed(failedDownloads)}>
              <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
              Retry Failed ({failedDownloads.length})
            </Button>
          )}
          {hasFinished && (
            <Button variant="ghost" size="sm" onClick={handleClearCompleted}>
              Clear Finished
            </Button>
          )}
        </div>
      </div>

      <Tabs value={downloadTab} onValueChange={(value) => setDownloadTab(value as DownloadTab)}>
        <TabsList className="grid w-full grid-cols-5 sm:w-auto sm:inline-flex">
          {DOWNLOAD_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="gap-1.5">
              <span>{tab.label}</span>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {tabCounts[tab.value]}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {visibleDownloadBatches.map((batch, batchIndex) => {
        const allItemsHidden = batch.items.every((item) => item.hidden);
        if (allItemsHidden && !showHidden) return null;

        const currentIndex = batch.items.findIndex((item) => isActiveDownloadStatus(item.status));
        const progressValue = Math.round(
          batch.items.reduce(
            (total, item) => total + (item.status === "completed" ? 100 : item.progress),
            0,
          ) / batch.items.length,
        );
        const resolvedCount = batch.items.filter(
          (item) =>
            item.status === "completed" || item.status === "error" || item.status === "cancelled",
        ).length;
        const failedBatchItems = batch.items.filter((item) => item.status === "error");
        const paused = batch.restored && currentIndex >= 0;

        return (
          <Card key={batch.id}>
            <CardHeader className="space-y-3 pb-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-sm">
                    Queue run {visibleDownloadBatches.length > 1 ? batchIndex + 1 : ""}
                  </CardTitle>
                  <Badge variant="secondary">
                    {resolvedCount}/{batch.items.length} finished
                  </Badge>
                </div>
                <Badge variant={paused ? "warning" : currentIndex >= 0 ? "default" : "success"}>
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
                    onClick={() => handleRetryFailed(failedBatchItems)}
                  >
                    <RotateCcw className="mr-1 h-3.5 w-3.5" />
                    Retry failed ({failedBatchItems.length})
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() =>
                    setExpandedBatchLogs((current) => {
                      const next = new Set(current);
                      if (next.has(batch.id)) next.delete(batch.id);
                      else next.add(batch.id);
                      return next;
                    })
                  }
                >
                  <Terminal className="mr-1 h-3.5 w-3.5" />
                  {expandedBatchLogs.has(batch.id) ? "Hide logs" : "Logs"}
                </Button>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Checkbox
                    id={`hide-all-queue-${batch.id}`}
                    checked={allItemsHidden}
                    onCheckedChange={(checked) => {
                      const hidden = checked === true;
                      for (const item of batch.items) {
                        if (Boolean(item.hidden) !== hidden) {
                          handleToggleHidden(item.id, hidden);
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
                    collapsedBatchItems.has(batch.id) ? "Show queue items" : "Collapse queue items"
                  }
                  title={collapsedBatchItems.has(batch.id) ? "Show items" : "Collapse items"}
                  onClick={() =>
                    setCollapsedBatchItems((current) => {
                      const next = new Set(current);
                      if (next.has(batch.id)) next.delete(batch.id);
                      else next.add(batch.id);
                      return next;
                    })
                  }
                >
                  {collapsedBatchItems.has(batch.id) ? (
                    <ChevronRight className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <Progress value={progressValue} className="h-2" />
            </CardHeader>
            {!collapsedBatchItems.has(batch.id) && (
              <CardContent className="space-y-2">
                {batch.items.map((item, index) => {
                  if (item.hidden && !showHidden) return null;
                  const statusLabel =
                    paused && (item.status === "downloading" || item.status === "post-processing")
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
                    paused && (item.status === "downloading" || item.status === "post-processing")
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
                        <div className="truncate text-sm font-medium">{item.title}</div>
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
                            onClick={() => void window.api.showInFolder(item.filePath!)}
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
                          onClick={() => handleRetry(item)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <div className="flex shrink-0 items-center gap-1">
                        <Checkbox
                          id={`hide-queue-download-${item.id}`}
                          checked={Boolean(item.hidden)}
                          onCheckedChange={(checked) =>
                            handleToggleHidden(item.id, checked === true)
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
            {expandedBatchLogs.has(batch.id) && (
              <CardContent className="pt-0">
                <LogBox items={batch.items.map(({ title, logs }) => ({ title, logs }))} />
              </CardContent>
            )}
          </Card>
        );
      })}

      {individualFilteredDownloads.length === 0 && visibleDownloadBatches.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
          <Sparkles className="h-8 w-8 text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium">
            {downloadTab === "all" && downloads.length > 0 && !showHidden
              ? "All downloads are hidden"
              : activeTabMeta.emptyLabel}
          </p>
          {downloadTab === "all" && downloads.length === 0 && (
            <p className="text-xs text-muted-foreground mt-1 max-w-sm">
              Paste any video or audio URL above, pick your preferred quality, and hit Download Now.
            </p>
          )}
        </div>
      ) : individualFilteredDownloads.length > 0 ? (
        <div className="space-y-3">
          {individualFilteredDownloads.map((item) => (
            <DownloadCard
              key={item.id}
              item={item}
              onCancel={handleCancel}
              onRetry={handleRetry}
              onRemove={handleRemove}
              onToggleHidden={handleToggleHidden}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
