import {
  ChevronDown,
  ChevronDownIcon,
  ChevronRight,
  FilePenLine,
  FolderOpen,
  Globe,
  ListMusic,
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

export type DownloadPlaylistBatch = {
  id: string;
  title: string;
  items: DownloadItem[];
  jobItem: DownloadItem;
  currentItemIndex: number;
  restored?: boolean;
};

const isActiveDownloadStatus = (status: DownloadItem["status"]) =>
  status === "queued" ||
  status === "downloading" ||
  status === "post-processing";

export interface DownloadPlaylistCardProps {
  playlist: DownloadPlaylistBatch;
  showHidden: boolean;
  logsExpanded: boolean;
  itemsCollapsed: boolean;
  onToggleLogs: (playlistId: string) => void;
  onToggleItemsCollapsed: (playlistId: string) => void;
  onToggleHidden: (id: string, hidden: boolean) => void;
  onCancel: (id: string) => void;
  onCancelPlaylist: (items: DownloadItem[]) => void;
  onRetry: (item: DownloadItem) => void;
  onRetryFailed: (items: DownloadItem[]) => void;
  onRemove: (id: string) => void;
}

export function DownloadPlaylistCard({
  playlist,
  showHidden,
  logsExpanded,
  itemsCollapsed,
  onToggleLogs,
  onToggleItemsCollapsed,
  onToggleHidden,
  onCancel,
  onCancelPlaylist,
  onRetry,
  onRetryFailed,
  onRemove,
}: DownloadPlaylistCardProps) {
  const allItemsHidden = Boolean(playlist.jobItem.hidden);
  if (allItemsHidden && !showHidden) return null;

  const currentIndex = playlist.currentItemIndex;
  const progressValue =
    playlist.items.length === 0
      ? 0
      : Math.round(
          playlist.items.reduce(
            (total, item) =>
              total + (item.status === "completed" ? 100 : item.progress),
            0,
          ) / playlist.items.length,
        );
  const resolvedCount = playlist.items.filter(
    (item) =>
      item.status === "completed" ||
      item.status === "error" ||
      item.status === "cancelled",
  ).length;
  // The playlist is still one yt-dlp job, represented by its first row.
  const activePlaylistItems = isActiveDownloadStatus(playlist.jobItem.status)
    ? [playlist.jobItem]
    : [];
  const failedPlaylistItems =
    playlist.jobItem.status === "error" ? [playlist.jobItem] : [];
  const paused = playlist.restored && currentIndex >= 0;
  const isPlaylistActive = isActiveDownloadStatus(playlist.jobItem.status);

  return (
    <Card>
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <ListMusic className="text-muted-foreground h-4 w-4 shrink-0" />
            <CardTitle className="truncate text-sm">{playlist.title}</CardTitle>
            <Badge variant="secondary" className="shrink-0">
              {resolvedCount}/{playlist.items.length} finished
            </Badge>
          </div>
          <Badge
            variant={
              paused ? "warning" : isPlaylistActive ? "default" : "success"
            }
          >
            {paused
              ? `Paused at item ${currentIndex + 1} of ${playlist.items.length}`
              : isPlaylistActive
                ? `Downloading ${currentIndex + 1} of ${playlist.items.length}`
                : "Playlist finished"}
          </Badge>
          {activePlaylistItems.length > 0 && (
            <Button
              variant="destructive"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => onCancelPlaylist(activePlaylistItems)}
            >
              <Square className="mr-1 h-3 w-3" />
              Stop all
            </Button>
          )}
          {failedPlaylistItems.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => onRetryFailed(failedPlaylistItems)}
            >
              <RotateCcw className="mr-1 h-3.5 w-3.5" />
              Retry failed ({failedPlaylistItems.length})
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => onToggleLogs(playlist.id)}
          >
            <Terminal className="mr-1 h-3.5 w-3.5" />
            {logsExpanded ? "Hide logs" : "Logs"}
          </Button>
          {!isPlaylistActive && (
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-destructive h-7 w-7 shrink-0"
              aria-label={`Remove ${playlist.title}`}
              title="Remove playlist from history"
              onClick={() => onRemove(playlist.jobItem.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
          <div className="flex shrink-0 items-center gap-1.5">
            <Checkbox
              id={`hide-all-playlist-${playlist.id}`}
              checked={allItemsHidden}
              onCheckedChange={(checked) => {
                const hidden = checked === true;
                onToggleHidden(playlist.jobItem.id, hidden);
              }}
            />
            <Label
              htmlFor={`hide-all-playlist-${playlist.id}`}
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
              itemsCollapsed ? "Show playlist items" : "Collapse playlist items"
            }
            title={itemsCollapsed ? "Show items" : "Collapse items"}
            onClick={() => onToggleItemsCollapsed(playlist.id)}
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
          {playlist.items.map((item, index) => {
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

            return (
              <Card key={item.id} className="bg-muted/20 shadow-none">
                <CardContent className="flex items-center gap-2 p-2">
                  <span className="text-muted-foreground w-6 shrink-0 text-center text-xs">
                    {index + 1}
                  </span>
                  {item.thumbnail && (
                    <img
                      src={item.thumbnail}
                      alt=""
                      className="h-12 w-20 shrink-0 rounded object-cover"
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
                    rel="noreferrer"
                    aria-label={`Open ${item.title}`}
                  >
                    <Globe />
                  </a>
                  {index === currentIndex &&
                    isActiveDownloadStatus(item.status) && (
                      <Button
                        variant="destructive"
                        size="icon"
                        className="h-7 w-7 shrink-0"
                        title="Stop playlist download"
                        aria-label="Stop playlist download"
                        onClick={() => onCancel(playlist.jobItem.id)}
                      >
                        <Square className="h-3 w-3" />
                      </Button>
                    )}
                  {index === currentIndex &&
                    item.status === "completed" &&
                    item.filePath && (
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
                  {index === currentIndex &&
                    (item.status === "error" ||
                      item.status === "cancelled") && (
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7 shrink-0"
                        title="Retry playlist download"
                        aria-label="Retry playlist download"
                        onClick={() => onRetry(playlist.jobItem)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </Button>
                    )}
                </CardContent>
              </Card>
            );
          })}
        </CardContent>
      )}
      {logsExpanded && (
        <CardContent className="pt-0">
          <DownloadLogTerminal
            items={playlist.items.map(({ title, logs, status }) => ({
              title,
              logs:
                logs.length > 0
                  ? logs
                  : status === "completed"
                    ? ["Download finished successfully."]
                    : logs,
            }))}
          />
        </CardContent>
      )}
    </Card>
  );
}
