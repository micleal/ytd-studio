import { useEffect, useMemo, useState } from "react";

import {
  AlertTriangle,
  AppWindow,
  CheckCircle2,
  Download,
  Film,
  FolderOpen,
  Music,
  Play,
  Power,
  RotateCcw,
  Settings,
  Square,
} from "lucide-react";

import type { DownloadItem } from "@ytd/shared";
import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";
import { Progress } from "@ytd/ui/components/progress";
import { ScrollArea } from "@ytd/ui/components/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@ytd/ui/components/tabs";

type TrayTab = "all" | "downloading" | "downloaded" | "error" | "queue";

function isDownloadingStatus(status: DownloadItem["status"]): boolean {
  return (
    status === "queued" ||
    status === "downloading" ||
    status === "post-processing"
  );
}

export function TrayPopover() {
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [savedQueue, setSavedQueue] = useState<DownloadItem[]>([]);
  const [tab, setTab] = useState<TrayTab>("all");
  const [serverRunning, setServerRunning] = useState<boolean | null>(null);

  useEffect(() => {
    document.title = "YTD Studio";

    const init = async () => {
      const [items, queue] = await Promise.all([
        window.api.getTrayDownloads(),
        window.api.getSavedQueue(),
      ]);
      const serverStatus = await window.api.getRemoteServerStatus();
      setDownloads(items);
      setSavedQueue(queue);
      setServerRunning(serverStatus.running);
    };

    void init();

    const unsubscribeDownloads = window.api.onTrayDownloadsUpdated((items) => {
      setDownloads(items);
    });

    const unsubscribeQueue = window.api.onSavedQueueUpdated(setSavedQueue);
    const unsubscribeServer = window.api.onRemoteServerStatus((status) =>
      setServerRunning(status.running),
    );

    return () => {
      unsubscribeDownloads();
      unsubscribeQueue();
      unsubscribeServer();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        void window.api.hideTrayWindow();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const relevantItems = useMemo(() => {
    return downloads
      .filter(
        (item) =>
          !item.hidden &&
          (isDownloadingStatus(item.status) ||
            item.status === "completed" ||
            item.status === "error"),
      )
      .sort((a, b) => {
        const aActive = isDownloadingStatus(a.status) ? 0 : 1;
        const bActive = isDownloadingStatus(b.status) ? 0 : 1;
        if (aActive !== bActive) return aActive - bActive;
        return b.createdAt - a.createdAt;
      });
  }, [downloads]);

  const counts = useMemo(
    () => ({
      all: relevantItems.length,
      downloading: relevantItems.filter((item) =>
        isDownloadingStatus(item.status),
      ).length,
      downloaded: relevantItems.filter((item) => item.status === "completed")
        .length,
      error: relevantItems.filter((item) => item.status === "error").length,
      queue: savedQueue.length,
    }),
    [relevantItems, savedQueue],
  );

  const filteredItems = useMemo(() => {
    switch (tab) {
      case "downloading":
        return relevantItems.filter((item) => isDownloadingStatus(item.status));
      case "downloaded":
        return relevantItems.filter((item) => item.status === "completed");
      case "error":
        return relevantItems.filter((item) => item.status === "error");
      case "queue":
        return savedQueue;
      default:
        return relevantItems;
    }
  }, [relevantItems, savedQueue, tab]);

  const emptyMessage =
    tab === "queue"
      ? "Your saved queue is empty"
      : tab === "downloading"
        ? "No active downloads"
        : tab === "downloaded"
          ? "No downloaded items yet"
          : tab === "error"
            ? "No failed downloads"
            : "No downloading, downloaded, or error items";

  const handleOpenPath = async (targetPath: string) => {
    await window.api.openPath(targetPath);
    await window.api.hideTrayWindow();
  };

  const handlePlayInApp = async (item: DownloadItem) => {
    if (!item.filePath) return;
    await window.api.runPlayer({
      filePath: item.filePath,
      title: item.title,
      uploader: item.uploader,
      thumbnail: item.thumbnail,
      mode: item.options.mode,
    });
    await window.api.hideTrayWindow();
  };

  const handleOpenPlayer = async () => {
    await window.api.openPlayer();
    await window.api.hideTrayWindow();
  };

  const handleShowInFolder = async (filePath: string) => {
    await window.api.showInFolder(filePath);
    await window.api.hideTrayWindow();
  };

  return (
    <div className="border-border bg-background text-foreground flex h-screen w-screen flex-col overflow-hidden border select-none">
      {/* Header */}
      <header className="bg-card/60 flex shrink-0 items-center justify-between border-b px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-6 w-6 items-center justify-center rounded-md ${import.meta.env.DEV ? "bg-sky-400" : "bg-primary"} text-primary-foreground`}
          >
            <Download className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold tracking-tight">
            YTD Studio{import.meta.env.DEV ? " · DEV" : ""}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge
            variant={serverRunning ? "secondary" : "destructive"}
            className="h-5 px-1.5 text-[10px]"
          >
            <span
              className={`mr-1 size-1.5 rounded-full ${serverRunning ? "bg-emerald-500" : "bg-current"}`}
            />
            Server{" "}
            {serverRunning === null
              ? "…"
              : serverRunning
                ? "online"
                : "offline"}
          </Badge>
          {counts.downloading > 0 ? (
            <Badge variant="default" className="h-5 px-1.5 text-[10px]">
              {counts.downloading} downloading
            </Badge>
          ) : (
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
              Idle
            </Badge>
          )}
        </div>
      </header>

      {/* Filter Tabs */}
      <div className="shrink-0 border-b px-3 py-2">
        <Tabs value={tab} onValueChange={(v) => setTab(v as TrayTab)}>
          <TabsList className="grid h-8 w-full grid-cols-5">
            <TabsTrigger value="all" className="gap-1 px-1.5 text-[11px]">
              <span>All</span>
              <span className="text-muted-foreground text-[10px] tabular-nums">
                {counts.all}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="downloading"
              className="gap-1 px-1.5 text-[11px]"
            >
              <span>Active</span>
              <span className="text-muted-foreground text-[10px] tabular-nums">
                {counts.downloading}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="downloaded"
              className="gap-1 px-1.5 text-[11px]"
            >
              <span>Done</span>
              <span className="text-muted-foreground text-[10px] tabular-nums">
                {counts.downloaded}
              </span>
            </TabsTrigger>
            <TabsTrigger value="error" className="gap-1 px-1.5 text-[11px]">
              <span>Errors</span>
              <span className="text-muted-foreground text-[10px] tabular-nums">
                {counts.error}
              </span>
            </TabsTrigger>
            <TabsTrigger value="queue" className="gap-1 px-1.5 text-[11px]">
              <span>Queue</span>
              <span className="text-muted-foreground text-[10px] tabular-nums">
                {counts.queue}
              </span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Items List */}
      <ScrollArea className="min-h-0 flex-1">
        {filteredItems.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center px-4 text-center">
            <Download className="text-muted-foreground/40 mb-2 h-7 w-7" />
            <p className="text-muted-foreground text-xs font-medium">
              {emptyMessage}
            </p>
          </div>
        ) : tab === "queue" ? (
          <div className="space-y-2 p-2.5">
            {filteredItems.map((item, index) => (
              <div
                key={item.id}
                className="bg-card/70 flex items-center gap-2.5 rounded-lg border p-2.5"
              >
                <span className="text-muted-foreground w-5 shrink-0 text-center text-[10px] tabular-nums">
                  {index + 1}
                </span>
                <div className="bg-muted flex h-8 w-11 shrink-0 items-center justify-center overflow-hidden rounded">
                  {item.thumbnail ? (
                    <img
                      src={item.thumbnail}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : item.options.mode === "audio" ? (
                    <Music className="text-muted-foreground h-4 w-4" />
                  ) : (
                    <Film className="text-muted-foreground h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-xs font-medium"
                    title={item.title}
                  >
                    {item.title}
                  </p>
                  <p className="text-muted-foreground truncate text-[10px]">
                    {item.options.mode === "audio"
                      ? `${item.options.audioFormat.toUpperCase()} Audio`
                      : `${item.options.videoQuality === "best" ? "Best" : `${item.options.videoQuality}p`} ${item.options.videoFormat.toUpperCase()}`}
                  </p>
                </div>
                <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                  Queued
                </Badge>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2 p-2.5">
            {filteredItems.map((item) => {
              const isActive = isDownloadingStatus(item.status);
              const isRunning =
                item.status === "downloading" ||
                item.status === "post-processing";

              return (
                <div
                  key={item.id}
                  className="bg-card/70 hover:bg-card rounded-lg border p-2.5 transition-colors"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="bg-muted flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden rounded">
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : item.options.mode === "audio" ? (
                        <Music className="text-muted-foreground h-4 w-4" />
                      ) : (
                        <Film className="text-muted-foreground h-4 w-4" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <p
                          className="truncate text-xs leading-snug font-medium"
                          title={item.title}
                        >
                          {item.title}
                        </p>

                        {item.status === "completed" && (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        )}
                        {item.status === "error" && (
                          <AlertTriangle className="text-destructive mt-0.5 h-3.5 w-3.5 shrink-0" />
                        )}
                        {isActive && (
                          <span className="text-primary shrink-0 font-mono text-[10px] tabular-nums">
                            {item.status === "queued"
                              ? "Queued"
                              : item.status === "post-processing"
                                ? "Processing"
                                : `${item.progress.toFixed(0)}%`}
                          </span>
                        )}
                      </div>

                      {isRunning && (
                        <div className="space-y-1">
                          <Progress value={item.progress} className="h-1" />
                          <div className="text-muted-foreground flex items-center justify-between font-mono text-[10px]">
                            <span className="truncate">
                              {item.speed || "Starting..."}
                            </span>
                            <span className="shrink-0">
                              {item.eta ? `ETA ${item.eta}` : ""}
                            </span>
                          </div>
                        </div>
                      )}

                      {item.status === "error" && item.error && (
                        <p
                          className="text-destructive line-clamp-2 font-mono text-[10px]"
                          title={item.error}
                        >
                          {item.error}
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-0.5">
                        <span className="text-muted-foreground truncate text-[10px]">
                          {item.options.mode === "audio"
                            ? `${item.options.audioFormat.toUpperCase()} Audio`
                            : `${item.options.videoQuality === "best" ? "Best" : `${item.options.videoQuality}p`} ${item.options.videoFormat.toUpperCase()}`}
                          {item.totalSize ? ` • ${item.totalSize}` : ""}
                        </span>

                        <div className="flex shrink-0 items-center gap-1">
                          {isActive && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground hover:text-destructive h-6 w-6"
                              onClick={() =>
                                void window.api.cancelDownload(item.id)
                              }
                              title="Cancel download"
                            >
                              <Square className="h-3 w-3" />
                            </Button>
                          )}

                          {item.status === "completed" && item.filePath && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="text-muted-foreground hover:text-foreground h-6 w-6"
                                onClick={() => void handlePlayInApp(item)}
                                title="Play in app"
                              >
                                <Play className="h-3 w-3" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="text-muted-foreground hover:text-foreground h-6 w-6"
                                onClick={() => {
                                  if (item.filePath) {
                                    void handleShowInFolder(item.filePath);
                                  }
                                }}
                                title="Show in folder"
                              >
                                <FolderOpen className="h-3 w-3" />
                              </Button>
                            </>
                          )}

                          {item.status === "completed" && !item.filePath && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground hover:text-foreground h-6 w-6"
                              onClick={() =>
                                void handleOpenPath(item.outputDir)
                              }
                              title="Open folder"
                            >
                              <FolderOpen className="h-3 w-3" />
                            </Button>
                          )}

                          {item.status === "error" && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground hover:text-foreground h-6 w-6"
                              onClick={() =>
                                void window.api.retryDownload(item.id)
                              }
                              title="Retry download"
                            >
                              <RotateCcw className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>

      {/* Footer Actions */}
      <footer className="bg-card/60 flex shrink-0 items-center gap-1.5 border-t p-2.5">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="h-8 px-2.5 text-xs"
          onClick={() => void handleOpenPlayer()}
          title="Open the media player"
        >
          <Play className="mr-1.5 h-3.5 w-3.5" />
          Player
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="h-8 flex-1 px-2.5 text-xs"
          onClick={() => void window.api.openMainWindow()}
        >
          <AppWindow className="mr-1.5 h-3.5 w-3.5" />
          Open Window
        </Button>

        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={() => void window.api.openSettingsFromTray()}
        >
          <Settings className="size-3.5" />
        </Button>

        <Button
          type="button"
          variant="destructive"
          size="icon-sm"
          onClick={() => void window.api.quitApp()}
          title="Quit YTD Studio"
        >
          <Power className="size-3.5" />
        </Button>
      </footer>
    </div>
  );
}
