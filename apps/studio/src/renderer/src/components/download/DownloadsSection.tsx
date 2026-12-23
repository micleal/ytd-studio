import type { Dispatch, SetStateAction } from "react";
import { Eye, EyeOff, RotateCcw, Sparkles } from "lucide-react";
import type { DownloadItem } from "@ytd/shared";
import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";
import { Tabs, TabsList, TabsTrigger } from "@ytd/ui/components/tabs";
import { DownloadCard } from "@/components/download/DownloadCard";
import { DownloadPlaylistCard } from "@/components/download/DownloadPlaylistCard";
import { DownloadQueueCard } from "./DownloadQueueCard";

type DownloadTab =
  | "all"
  | "downloading"
  | "completed"
  | "cancelled"
  | "error"
  | "hidden";
type DownloadQueueBatch = {
  id: string;
  items: DownloadItem[];
  restored?: boolean;
};
type DownloadTabMeta = { emptyLabel: string };

const DOWNLOAD_TABS: ReadonlyArray<{ value: DownloadTab; label: string }> = [
  { value: "all", label: "All" },
  { value: "downloading", label: "Downloading" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "error", label: "Failed" },
  { value: "hidden", label: "Hidden" },
];

const toggleInSet = (
  setter: Dispatch<SetStateAction<Set<string>>>,
  id: string,
) =>
  setter((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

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
  handleCancelBatch: (items: DownloadItem[]) => void;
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
  handleCancelBatch,
  handleRetry,
  handleRetryFailed,
  handleRemove,
}: DownloadsSectionProps) {
  const failedDownloads = downloads.filter((item) => item.status === "error");

  const combinedEntries: Array<
    | {
        kind: "batch";
        batch: DownloadQueueBatch;
        batchIndex: number;
        startedAt: number;
      }
    | { kind: "item"; item: DownloadItem; startedAt: number }
  > = [
    ...visibleDownloadBatches.map((batch, batchIndex) => ({
      kind: "batch" as const,
      batch,
      batchIndex,
      startedAt:
        batch.items.length > 0
          ? Math.max(...batch.items.map((item) => item.createdAt))
          : 0,
    })),
    ...individualFilteredDownloads.map((item) => ({
      kind: "item" as const,
      item,
      startedAt: item.createdAt,
    })),
  ].sort((a, b) => b.startedAt - a.startedAt);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">Downloads</h2>
          <Badge variant="secondary">{visibleDownloads.length}</Badge>
        </div>
        <div className="flex items-center gap-2">
          {hiddenCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowHidden((prev) => !prev)}
            >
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleRetryFailed(failedDownloads)}
            >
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

      <Tabs
        value={downloadTab}
        onValueChange={(value) => setDownloadTab(value as DownloadTab)}
      >
        <TabsList
          className={`grid w-full ${showHidden ? "grid-cols-6" : "grid-cols-5"} sm:w-auto sm:inline-flex`}
        >
          {DOWNLOAD_TABS.filter(
            (tab) => tab.value !== "hidden" || showHidden,
          ).map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="gap-1.5">
              <span>{tab.label}</span>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {tab.value === "hidden" ? hiddenCount : tabCounts[tab.value]}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {combinedEntries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
          <Sparkles className="h-8 w-8 text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium">
            {downloadTab === "all" && downloads.length > 0 && !showHidden
              ? "All downloads are hidden"
              : activeTabMeta.emptyLabel}
          </p>
          {downloadTab === "all" && downloads.length === 0 && (
            <p className="text-xs text-muted-foreground mt-1 max-w-sm">
              Paste any video or audio URL above, pick your preferred quality,
              and hit Download Now.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {combinedEntries.map((entry) =>
            entry.kind === "batch" ? (
              <DownloadQueueCard
                key={entry.batch.id}
                batch={entry.batch}
                label={`Queue run ${visibleDownloadBatches.length > 1 ? entry.batchIndex + 1 : ""}`}
                showHidden={showHidden}
                logsExpanded={expandedBatchLogs.has(entry.batch.id)}
                itemsCollapsed={collapsedBatchItems.has(entry.batch.id)}
                onToggleLogs={(id) => toggleInSet(setExpandedBatchLogs, id)}
                onToggleItemsCollapsed={(id) =>
                  toggleInSet(setCollapsedBatchItems, id)
                }
                onToggleHidden={handleToggleHidden}
                onCancel={handleCancel}
                onCancelBatch={handleCancelBatch}
                onRetry={handleRetry}
                onRetryFailed={handleRetryFailed}
              />
            ) : entry.item.options.downloadPlaylist ? (
              <DownloadPlaylistCard
                key={entry.item.id}
                playlist={{
                  id: entry.item.id,
                  title: entry.item.title,
                  jobItem: entry.item,
                  currentItemIndex: Math.max(
                    0,
                    (entry.item.currentPlaylistIndex ?? 1) - 1,
                  ),
                  items: entry.item.playlistEntries?.map((video, index) => {
                    const playlistIndex = index + 1;
                    const progress = entry.item.playlistProgress?.find(
                      (itemProgress) => itemProgress.index === playlistIndex,
                    );
                    const filePath = entry.item.playlistFiles?.find(
                      (file) => file.index === playlistIndex,
                    )?.path;
                    const isCurrent =
                      playlistIndex === (entry.item.currentPlaylistIndex ?? 1);
                    return {
                      ...entry.item,
                      id: `${entry.item.id}:${video.id}`,
                      url: video.url,
                      title: video.title,
                      thumbnail: video.thumbnail,
                      uploader: video.uploader,
                      status: progress?.status ?? (filePath ? "completed" : isCurrent ? entry.item.status : "queued"),
                      progress: progress?.progress ?? (filePath ? 100 : isCurrent ? entry.item.progress : 0),
                      speed: isCurrent ? entry.item.speed : progress?.speed ?? "",
                      eta: isCurrent ? entry.item.eta : progress?.eta ?? "",
                      filePath: filePath ?? (isCurrent ? entry.item.filePath : null),
                      error: isCurrent ? entry.item.error : null,
                      logs: isCurrent ? entry.item.logs : [],
                      createdAt: entry.item.createdAt + index,
                    };
                  }) ?? [entry.item],
                }}
                showHidden={showHidden}
                logsExpanded={expandedBatchLogs.has(entry.item.id)}
                itemsCollapsed={collapsedBatchItems.has(entry.item.id)}
                onToggleLogs={(id) => toggleInSet(setExpandedBatchLogs, id)}
                onToggleItemsCollapsed={(id) =>
                  toggleInSet(setCollapsedBatchItems, id)
                }
                onToggleHidden={handleToggleHidden}
                onCancel={handleCancel}
                onCancelPlaylist={handleCancelBatch}
                onRetry={handleRetry}
                onRetryFailed={handleRetryFailed}
              />
            ) : (
              <DownloadCard
                key={entry.item.id}
                item={entry.item}
                onCancel={handleCancel}
                onRetry={handleRetry}
                onRemove={handleRemove}
                onToggleHidden={handleToggleHidden}
              />
            ),
          )}
        </div>
      )}
    </section>
  );
}
