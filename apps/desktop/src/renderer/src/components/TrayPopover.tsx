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
import type { AppSettings, DownloadItem } from "@ytd/shared";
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

function applyThemeMode(themeMode: AppSettings["theme"]): void {
  const root = document.documentElement;
  if (themeMode === "dark") {
    root.classList.add("dark");
  } else if (themeMode === "light") {
    root.classList.remove("dark");
  } else {
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    root.classList.toggle("dark", prefersDark);
  }
}

export function TrayPopover() {
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [savedQueue, setSavedQueue] = useState<DownloadItem[]>([]);
  const [tab, setTab] = useState<TrayTab>("all");
  const [theme, setTheme] = useState<AppSettings["theme"]>("dark");

  useEffect(() => {
    document.title = "YTD Studio";

    const init = async () => {
      const [items, settings, queue] = await Promise.all([
        window.api.getTrayDownloads(),
        window.api.getSettings(),
        window.api.getSavedQueue(),
      ]);
      setDownloads(items);
      setSavedQueue(queue);
      setTheme(settings.theme);
      applyThemeMode(settings.theme);
    };

    void init();

    const unsubscribeDownloads = window.api.onTrayDownloadsUpdated((items) => {
      setDownloads(items);
    });

    const unsubscribeSettings = window.api.onSettingsChanged((nextSettings) => {
      setTheme(nextSettings.theme);
      applyThemeMode(nextSettings.theme);
    });
    const unsubscribeQueue = window.api.onSavedQueueUpdated(setSavedQueue);

    return () => {
      unsubscribeDownloads();
      unsubscribeSettings();
      unsubscribeQueue();
    };
  }, []);

  useEffect(() => {
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyThemeMode("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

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
    <div className="flex h-screen w-screen select-none flex-col overflow-hidden border border-border bg-background text-foreground">
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between border-b bg-card/60 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <div className={`flex h-6 w-6 items-center justify-center rounded-md ${import.meta.env.DEV ? "bg-sky-400" : "bg-primary"} text-primary-foreground`}>
            <Download className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold tracking-tight">
            YTD Studio{import.meta.env.DEV ? " · DEV" : ""}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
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
            <TabsTrigger value="all" className="px-1.5 text-[11px] gap-1">
              <span>All</span>
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {counts.all}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="downloading"
              className="px-1.5 text-[11px] gap-1"
            >
              <span>Active</span>
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {counts.downloading}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="downloaded"
              className="px-1.5 text-[11px] gap-1"
            >
              <span>Done</span>
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {counts.downloaded}
              </span>
            </TabsTrigger>
            <TabsTrigger value="error" className="px-1.5 text-[11px] gap-1">
              <span>Errors</span>
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {counts.error}
              </span>
            </TabsTrigger>
            <TabsTrigger value="queue" className="px-1.5 text-[11px] gap-1">
              <span>Queue</span>
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {counts.queue}
              </span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Items List */}
      <ScrollArea className="flex-1 min-h-0">
        {filteredItems.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center px-4 text-center">
            <Download className="mb-2 h-7 w-7 text-muted-foreground/40" />
            <p className="text-xs font-medium text-muted-foreground">
              {emptyMessage}
            </p>
          </div>
        ) : tab === "queue" ? (
          <div className="space-y-2 p-2.5">
            {filteredItems.map((item, index) => (
              <div
                key={item.id}
                className="flex items-center gap-2.5 rounded-lg border bg-card/70 p-2.5"
              >
                <span className="w-5 shrink-0 text-center text-[10px] tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
                <div className="flex h-8 w-11 shrink-0 items-center justify-center overflow-hidden rounded bg-muted">
                  {item.thumbnail ? (
                    <img
                      src={item.thumbnail}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : item.options.mode === "audio" ? (
                    <Music className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Film className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-xs font-medium"
                    title={item.title}
                  >
                    {item.title}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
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
                  className="rounded-lg border bg-card/70 p-2.5 transition-colors hover:bg-card"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden rounded bg-muted">
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : item.options.mode === "audio" ? (
                        <Music className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Film className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <p
                          className="truncate text-xs font-medium leading-snug"
                          title={item.title}
                        >
                          {item.title}
                        </p>

                        {item.status === "completed" && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500 mt-0.5" />
                        )}
                        {item.status === "error" && (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-destructive mt-0.5" />
                        )}
                        {isActive && (
                          <span className="shrink-0 text-[10px] font-mono text-primary tabular-nums">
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
                          <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground">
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
                          className="line-clamp-2 text-[10px] font-mono text-destructive"
                          title={item.error}
                        >
                          {item.error}
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-0.5">
                        <span className="truncate text-[10px] text-muted-foreground">
                          {item.options.mode === "audio"
                            ? `${item.options.audioFormat.toUpperCase()} Audio`
                            : `${item.options.videoQuality === "best" ? "Best" : `${item.options.videoQuality}p`} ${item.options.videoFormat.toUpperCase()}`}
                          {item.totalSize ? ` • ${item.totalSize}` : ""}
                        </span>

                        <div className="flex items-center gap-1 shrink-0">
                          {isActive && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-muted-foreground hover:text-destructive"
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
                                className="h-6 w-6 text-muted-foreground hover:text-foreground"
                                onClick={() => void handlePlayInApp(item)}
                                title="Play in app"
                              >
                                <Play className="h-3 w-3" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-muted-foreground hover:text-foreground"
                                onClick={() =>
                                  void handleShowInFolder(item.filePath!)
                                }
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
                              className="h-6 w-6 text-muted-foreground hover:text-foreground"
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
                              className="h-6 w-6 text-muted-foreground hover:text-foreground"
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
      <footer className="flex shrink-0 items-center gap-1.5 border-t bg-card/60 p-2.5">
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
