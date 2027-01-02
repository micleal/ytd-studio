import type { SubmitEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

import { AlertTriangle, X } from "lucide-react";

import type {
  AppSettings,
  AudioFormat,
  AudioQuality,
  BinaryStatus,
  DownloadItem,
  DownloadMode,
  DownloadOptions,
  PlayerMediaPlaylist,
  VideoFormat,
  VideoMetadata,
  VideoQuality,
} from "@ytd/shared";
import { cn } from "@ytd/ui";
import { Button } from "@ytd/ui/components/button";
import { ScrollArea } from "@ytd/ui/components/scroll-area";
import { Skeleton } from "@ytd/ui/components/skeleton";
import { Toaster, toast } from "@ytd/ui/components/toast";

import { Composer } from "@/components/composer/Composer";
import { DownloaderSavedQueue } from "@/components/composer/DownloaderSavedQueue";
import { subtitleTrackKey } from "@/components/composer/MetadadaSubtitleLanguage";
import { MetadataPreview } from "@/components/composer/MetadataPreview";
import { ConfirmDownloadDialog } from "@/components/ConfirmDownloadDialog";
import { ActiveDownloadsPopup } from "@/components/download/ActiveDownloadsPopup";
import { DownloadsSection } from "@/components/download/DownloadsSection";
import { LibraryView } from "@/components/library/LibraryView";
import { MainHeader } from "@/components/MainHeader";
import { SettingsDialog } from "@/components/settings/SettingsDialog";
import { TitleBar } from "@/components/TitleBar";

type DownloadTab =
  | "all"
  | "downloading"
  | "completed"
  | "cancelled"
  | "error"
  | "hidden";
type DownloadBatch = { id: string; itemIds: string[]; restored?: boolean };
const METADATA_HISTORY_STORAGE_KEY = "analyzed-metadata-history";

const DOWNLOAD_TABS: ReadonlyArray<{
  value: DownloadTab;
  label: string;
  emptyLabel: string;
}> = [
  { value: "all", label: "All", emptyLabel: "No downloads yet" },
  {
    value: "downloading",
    label: "Downloading",
    emptyLabel: "No active downloads",
  },
  {
    value: "completed",
    label: "Completed",
    emptyLabel: "No completed downloads",
  },
  {
    value: "cancelled",
    label: "Cancelled",
    emptyLabel: "No cancelled downloads",
  },
  { value: "error", label: "Failed", emptyLabel: "No failed downloads" },
];

function isActiveDownloadStatus(status: DownloadItem["status"]): boolean {
  return (
    status === "queued" ||
    status === "downloading" ||
    status === "post-processing"
  );
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.hostname.includes(".")
    );
  } catch {
    return false;
  }
}

function withoutPlaylistSearchParam(value: string): string {
  try {
    const parsed = new URL(value);
    parsed.searchParams.delete("list");
    return parsed.toString();
  } catch {
    return value;
  }
}

function hasPlaylistSearchParam(value: string): boolean {
  try {
    return Boolean(new URL(value).searchParams.get("list"));
  } catch {
    return false;
  }
}

function defaultSubtitleSelection(
  tracks: VideoMetadata["subtitleTracks"],
  current: string[] = [],
): string[] {
  const availableKeys = new Set(tracks.map(subtitleTrackKey));
  const retained = current.filter((key) => availableKeys.has(key));
  if (retained.length > 0) return retained;
  const preferred =
    tracks.find(
      (track) =>
        track.source === "write" && /^en(?:[-_]|$)/i.test(track.language),
    ) ?? tracks.find((track) => track.source === "write");
  return preferred ? [subtitleTrackKey(preferred)] : [];
}

export default function MainWindow() {
  const [settings, setSettings] = useState<AppSettings>({
    outputDir: "",
    domainDownloadDirs: {},
    ytDlpPath: "yt-dlp",
    ffmpegPath: "ffmpeg",
    ytDlpCheckInterval: "weekly",
    lastYtDlpCheckAt: null,
    ytDlpDebugMode: false,
    cookiesFromBrowser: "none",
    videoQuality: "1080",
    videoFormat: "mp4",
    theme: "dark",
    playerTitleBarStyle: "overlay",
    saveDownloadHistory: true,
    autoAnalyzeUrl: true,
    closeToTaskbar: false,
    startMinimizedToTray: false,
    launchAtStartup: false,
    subtitleFontSize: 16,
    subtitleBackgroundEnabled: true,
    subtitleColor: "white",
    volume: 1,
    hardwareAcceleration: true,
    directCompositionOverlays: true,
    updateChannel: "release",
  });
  const [binaryStatus, setBinaryStatus] = useState<BinaryStatus | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryMetadataOpen, setLibraryMetadataOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const handleSettingsShortcut = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.code === "Comma") {
        event.preventDefault();
        setSettingsOpen(true);
      }
    };
    window.addEventListener("keydown", handleSettingsShortcut);
    return () => window.removeEventListener("keydown", handleSettingsShortcut);
  }, []);
  const [confirmDownloadOpen, setConfirmDownloadOpen] = useState(false);
  const [customFileName, setCustomFileName] = useState("");

  // Composer state
  const [url, setUrl] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  const [metadataHistory, setMetadataHistory] = useState<VideoMetadata[]>(
    () => {
      try {
        const parsed: unknown = JSON.parse(
          localStorage.getItem(METADATA_HISTORY_STORAGE_KEY) || "[]",
        );
        return Array.isArray(parsed)
          ? (parsed as VideoMetadata[]).slice(0, 20)
          : [];
      } catch {
        return [];
      }
    },
  );
  const [savedQueue, setSavedQueue] = useState<DownloadItem[]>([]);

  const [mode, setMode] = useState<DownloadMode>("video");
  const [videoQuality, setVideoQuality] = useState<VideoQuality>("1080");
  const [videoFormat, setVideoFormat] = useState<VideoFormat>("mp4");
  const [audioFormat, setAudioFormat] = useState<AudioFormat>("mp3");
  const [audioQuality, setAudioQuality] = useState<AudioQuality>("0");
  const [embedSubtitles, setEmbedSubtitles] = useState(true);
  const [selectedSubtitleTracks, setSelectedSubtitleTracks] = useState<
    string[]
  >([]);
  const [embedThumbnail, setEmbedThumbnail] = useState(true);
  const [embedMetadata, setEmbedMetadata] = useState(true);
  const [sponsorBlock, setSponsorBlock] = useState(false);
  const [downloadPlaylist, setDownloadPlaylist] = useState(false);

  // Downloads list
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const downloadsRef = useRef(downloads);
  useEffect(() => {
    downloadsRef.current = downloads;
  }, [downloads]);
  const [downloadBatches, setDownloadBatches] = useState<DownloadBatch[]>([]);
  const [showHidden, setShowHidden] = useState(false);
  const [downloadTab, setDownloadTab] = useState<DownloadTab>("all");
  const [historyHydrated, setHistoryHydrated] = useState(false);
  const [savedQueueHydrated, setSavedQueueHydrated] = useState(false);
  const [queueProgressHydrated, setQueueProgressHydrated] = useState(false);
  const [expandedBatchLogs, setExpandedBatchLogs] = useState<Set<string>>(
    () => new Set(),
  );
  const [collapsedBatchItems, setCollapsedBatchItems] = useState<Set<string>>(
    () => new Set(),
  );
  const [savedQueueCollapsed, setSavedQueueCollapsed] = useState(false);
  const lastSavedFinishedRef = useRef<DownloadItem[]>([]);
  const analyzeRequestIdRef = useRef(0);
  const lastAnalyzedUrlRef = useRef<string | null>(null);
  const skipAutoAnalyzeUrlRef = useRef<string | null>(null);
  const downloadCompletionWaitersRef = useRef(new Map<string, () => void>());
  const terminalDownloadIdsRef = useRef(new Set<string>());
  const createdPlaylistIdsRef = useRef(new Set<string>());
  const startupActiveDownloadIdsRef = useRef(new Set<string>());
  const autoResumeStartedRef = useRef(false);

  useEffect(() => {
    if (!savedQueueHydrated) return;
    void window.api.saveSavedQueue(savedQueue);
  }, [savedQueue, savedQueueHydrated]);

  useEffect(() => {
    try {
      localStorage.setItem(
        METADATA_HISTORY_STORAGE_KEY,
        JSON.stringify(metadataHistory),
      );
    } catch {
      // Keep analyzed history available for the current session if storage is unavailable.
    }
  }, [metadataHistory]);

  useEffect(() => {
    if (!queueProgressHydrated) return;
    const batchIds = new Set(downloadBatches.flatMap((batch) => batch.itemIds));
    const items = downloads.filter((item) => batchIds.has(item.id));
    void window.api.saveQueueProgress({
      batches: downloadBatches.map(({ id, itemIds }) => ({ id, itemIds })),
      items,
    });
  }, [downloadBatches, downloads, queueProgressHydrated]);

  // Initial load & IPC progress listener
  useEffect(() => {
    const init = async () => {
      const [
        loadedSettings,
        binaries,
        loadedHistory,
        loadedSavedQueue,
        currentDownloads,
        queueProgress,
      ] = await Promise.all([
        window.api.getSettings(),
        window.api.checkBinaries(),
        window.api.getHistory(),
        window.api.getSavedQueue(),
        window.api.getTrayDownloads(),
        window.api.getQueueProgress(),
      ]);
      setSettings(loadedSettings);
      setVideoQuality(loadedSettings.videoQuality);
      setBinaryStatus(binaries);
      const restoredById = new Map<string, DownloadItem>();
      for (const item of queueProgress.items) restoredById.set(item.id, item);
      for (const item of currentDownloads.filter((i) =>
        isActiveDownloadStatus(i.status),
      )) {
        restoredById.set(item.id, item);
      }
      if (loadedSettings.saveDownloadHistory) {
        for (const item of loadedHistory) restoredById.set(item.id, item);
      }
      const restoredDownloads = [...restoredById.values()];
      lastSavedFinishedRef.current = loadedSettings.saveDownloadHistory
        ? loadedHistory
        : [];
      setDownloads((previous) => {
        // Keep any progress events received while the startup snapshot was loading.
        const previousById = new Map(previous.map((item) => [item.id, item]));
        const restoredIds = new Set(restoredDownloads.map((item) => item.id));
        const receivedDuringLoad = previous.filter(
          (item) => !restoredIds.has(item.id),
        );
        return [
          ...receivedDuringLoad,
          ...restoredDownloads.map((item) => previousById.get(item.id) ?? item),
        ];
      });
      const activeIds = new Set(
        currentDownloads
          .filter((item) => isActiveDownloadStatus(item.status))
          .map((item) => item.id),
      );
      startupActiveDownloadIdsRef.current = activeIds;
      setDownloadBatches(
        queueProgress.batches.map((batch) => ({
          ...batch,
          restored: batch.itemIds.some((id) => {
            const item = queueProgress.items.find((entry) => entry.id === id);
            return Boolean(
              item && isActiveDownloadStatus(item.status) && !activeIds.has(id),
            );
          }),
        })),
      );
      setQueueProgressHydrated(true);
      let queueToRestore = loadedSavedQueue;
      if (queueToRestore.length === 0) {
        try {
          const legacyQueue = JSON.parse(
            localStorage.getItem("saved-download-queue") || "[]",
          ) as DownloadItem[];
          if (Array.isArray(legacyQueue)) queueToRestore = legacyQueue;
        } catch {
          // Ignore invalid browser storage and start with the disk queue.
        }
      }
      setSavedQueue(queueToRestore);
      setSavedQueueHydrated(true);
      setHistoryHydrated(true);
    };
    void init();

    const unsubscribe = window.api.onDownloadProgress((event) => {
      setDownloadBatches((prev) =>
        prev.some((batch) => batch.itemIds.includes(event.id) && batch.restored)
          ? prev.map((batch) =>
              batch.itemIds.includes(event.id) && batch.restored
                ? { ...batch, restored: false }
                : batch,
            )
          : prev,
      );
      if (
        event.status === "completed" ||
        event.status === "error" ||
        event.status === "cancelled"
      ) {
        terminalDownloadIdsRef.current.add(event.id);
        downloadCompletionWaitersRef.current.get(event.id)?.();
        downloadCompletionWaitersRef.current.delete(event.id);
      }
      if (event.status === "completed") {
        const completedItem = downloadsRef.current.find(
          (item) => item.id === event.id,
        );
        if (
          completedItem?.options.downloadPlaylist &&
          !createdPlaylistIdsRef.current.has(completedItem.id)
        ) {
          createdPlaylistIdsRef.current.add(completedItem.id);
          const fileByIndex = new Map(
            (event.playlistFiles ?? completedItem.playlistFiles ?? []).map(
              ({ index, path }) => [index, path],
            ),
          );
          const singlePlaylistEntryPath =
            completedItem.playlistEntries?.length === 1
              ? (event.filePath ?? completedItem.filePath ?? undefined)
              : undefined;
          const medias = (completedItem.playlistEntries ?? []).flatMap(
            (video, index) => {
              const filepath =
                fileByIndex.get(index + 1) ??
                (index === 0 ? singlePlaylistEntryPath : undefined);
              return filepath
                ? [
                    {
                      filepath,
                      title: video.title,
                      author: video.uploader,
                      uploader: video.uploader,
                      thumbnail: video.thumbnail,
                      mode: completedItem.options.mode,
                      originalUrl: video.url,
                    },
                  ]
                : [];
            },
          );
          if (medias.length > 0) {
            const playlist: PlayerMediaPlaylist = {
              id: `download-${completedItem.id}`,
              label: completedItem.title,
              src: completedItem.url,
              medias,
            };
            void window.api.savePlayerMediaPlaylist(playlist).catch((error) => {
              createdPlaylistIdsRef.current.delete(completedItem.id);
              toast.add({
                title: "Playlist could not be added to player",
                description:
                  error instanceof Error
                    ? error.message
                    : "Failed to save the playlist.",
                type: "warning",
              });
            });
          } else {
            createdPlaylistIdsRef.current.delete(completedItem.id);
            toast.add({
              title: "Playlist could not be added to player",
              description:
                "The download finished, but no downloaded video files could be matched to the playlist items.",
              type: "warning",
            });
          }
        }
      }
      setDownloads((prev) =>
        prev.map((item) => {
          if (item.id !== event.id) return item;
          if (
            item.status === "cancelled" ||
            item.status === "completed" ||
            item.status === "error"
          ) {
            return item;
          }
          return {
            ...item,
            playlistEntries: event.playlistEntry
              ? (() => {
                  const entries = [...(item.playlistEntries ?? [])];
                  while (entries.length < event.playlistEntry.index) {
                    const index = entries.length;
                    entries.push({
                      id: `${index + 1}`,
                      title: `Video ${index + 1}`,
                      url: item.url,
                      thumbnail: null,
                      uploader: "Unknown",
                    });
                  }
                  entries[event.playlistEntry.index - 1] =
                    event.playlistEntry.video;
                  return entries;
                })()
              : item.playlistEntries,
            status: event.status ?? item.status,
            progress: event.progress ?? item.progress,
            speed: event.speed !== undefined ? event.speed : item.speed,
            eta: event.eta !== undefined ? event.eta : item.eta,
            totalSize:
              event.totalSize !== undefined ? event.totalSize : item.totalSize,
            filePath:
              event.filePath !== undefined ? event.filePath : item.filePath,
            playlistFiles:
              event.playlistFiles !== undefined
                ? event.playlistFiles
                : item.playlistFiles,
            playlistProgress: (() => {
              const nextProgress =
                event.playlistProgress ??
                (event.playlistIndex
                  ? {
                      index: event.playlistIndex,
                      status: event.filePath
                        ? ("completed" as const)
                        : ("downloading" as const),
                      progress: event.filePath ? 100 : item.progress,
                      speed: event.filePath ? "" : item.speed,
                      eta: event.filePath ? "" : item.eta,
                    }
                  : undefined);
              return nextProgress
                ? [
                    ...(item.playlistProgress ?? []).filter(
                      (progress) => progress.index !== nextProgress.index,
                    ),
                    nextProgress,
                  ]
                : item.playlistProgress;
            })(),
            currentPlaylistIndex:
              event.currentPlaylistIndex !== undefined
                ? event.currentPlaylistIndex
                : item.currentPlaylistIndex,
            error: event.error !== undefined ? event.error : item.error,
            logs: (() => {
              const logLine = event.logLine;
              if (!logLine) return item.logs;
              const streamMatch = logLine.match(/^\[stream:([^\]]+)\]/);
              if (!streamMatch) return [...item.logs.slice(-150), logLine];
              const streamKey = streamMatch[1];
              const existingIndex = item.logs.findIndex((line) =>
                line.startsWith(`[stream:${streamKey}]`),
              );
              if (existingIndex < 0) return [...item.logs.slice(-150), logLine];
              return item.logs.map((line, index) =>
                index === existingIndex ? logLine : line,
              );
            })(),
          };
        }),
      );
    });

    const unsubscribeOpenSettings = window.api.onOpenSettings(() => {
      setSettingsOpen(true);
    });

    const unsubscribeSettingsChanged = window.api.onSettingsChanged(
      (updated) => {
        setSettings(updated);
      },
    );

    const unsubscribeReset = window.api.onDownloadReset((id) => {
      setDownloads((prev) =>
        prev.map((d) =>
          d.id === id
            ? {
                ...d,
                status: "queued",
                progress: 0,
                speed: "",
                eta: "",
                error: null,
                logs: [],
              }
            : d,
        ),
      );
    });

    const unsubscribeStarted = window.api.onDownloadStarted((item) => {
      setDownloads((prev) =>
        prev.some((d) => d.id === item.id) ? prev : [item, ...prev],
      );
    });

    return () => {
      unsubscribe();
      unsubscribeOpenSettings();
      unsubscribeSettingsChanged();
      unsubscribeReset();
      unsubscribeStarted();
    };
  }, []);

  const handleVideoQualityChange = useCallback((quality: VideoQuality) => {
    setVideoQuality(quality);
    setSettings((current) => ({ ...current, videoQuality: quality }));
    void window.api.updateSettings({ videoQuality: quality });
  }, []);

  // Persist finished downloads when history saving is enabled
  useEffect(() => {
    if (!historyHydrated || !settings.saveDownloadHistory) return;

    const finished = downloads.filter(
      (item) =>
        item.status === "completed" ||
        item.status === "error" ||
        item.status === "cancelled",
    );
    const prev = lastSavedFinishedRef.current;
    if (
      finished.length === prev.length &&
      finished.every((item, i) => item === prev[i])
    ) {
      return;
    }

    lastSavedFinishedRef.current = finished;
    void window.api.saveHistory(finished);
  }, [downloads, historyHydrated, settings.saveDownloadHistory]);

  const handleSaveSettings = async (partial: Partial<AppSettings>) => {
    const prevSaveHistory = settings.saveDownloadHistory;
    const updated = await window.api.updateSettings(partial);
    setSettings(updated);

    if (prevSaveHistory && !updated.saveDownloadHistory) {
      lastSavedFinishedRef.current = [];
      await window.api.clearHistory();
    } else if (!prevSaveHistory && updated.saveDownloadHistory) {
      const finished = downloads.filter(
        (item) =>
          item.status === "completed" ||
          item.status === "error" ||
          item.status === "cancelled",
      );
      lastSavedFinishedRef.current = finished;
      await window.api.saveHistory(finished);
    }
  };

  const handleRecheckBinaries = async () => {
    const status = await window.api.checkBinaries();
    setBinaryStatus(status);
  };

  const runAnalyze = useCallback(
    async (cleanUrl: string, includePlaylist = downloadPlaylist) => {
      const analyzeUrl = includePlaylist
        ? cleanUrl
        : withoutPlaylistSearchParam(cleanUrl);
      const requestId = ++analyzeRequestIdRef.current;
      lastAnalyzedUrlRef.current = analyzeUrl;
      setAnalyzing(true);
      setAnalyzeError(null);
      setMetadata(null);

      try {
        const info = await window.api.fetchMetadata(analyzeUrl);
        if (analyzeRequestIdRef.current !== requestId) return;
        setMetadata(info);
        setSelectedSubtitleTracks((current) =>
          defaultSubtitleSelection(info.subtitleTracks, current),
        );
        setMetadataHistory((current) =>
          [
            info,
            ...current.filter((entry) => entry.webpageUrl !== info.webpageUrl),
          ].slice(0, 20),
        );
        setDownloadPlaylist(info.isPlaylist);
      } catch (err) {
        if (analyzeRequestIdRef.current !== requestId) return;
        setAnalyzeError(
          err instanceof Error ? err.message : "Failed to fetch video info",
        );
      } finally {
        if (analyzeRequestIdRef.current === requestId) {
          setAnalyzing(false);
        }
      }
    },
    [downloadPlaylist],
  );

  const handleSelectMetadataHistory = (entry: VideoMetadata) => {
    analyzeRequestIdRef.current += 1;
    lastAnalyzedUrlRef.current = entry.webpageUrl;
    skipAutoAnalyzeUrlRef.current = entry.webpageUrl;
    setUrl(entry.webpageUrl);
    setMetadata(entry);
    setAnalyzeError(null);
    setAnalyzing(false);
    setDownloadPlaylist(entry.isPlaylist);
    setSelectedSubtitleTracks((current) =>
      defaultSubtitleSelection(entry.subtitleTracks, current),
    );
  };

  const handleDeleteMetadataHistory = (webpageUrl: string) => {
    setMetadataHistory((current) =>
      current.filter((entry) => entry.webpageUrl !== webpageUrl),
    );
  };

  // Auto-analyze valid URLs when enabled
  useEffect(() => {
    const cleanUrl = url.trim();
    if (cleanUrl && skipAutoAnalyzeUrlRef.current === cleanUrl) {
      skipAutoAnalyzeUrlRef.current = null;
      return;
    }
    if (
      !cleanUrl ||
      !settings.autoAnalyzeUrl ||
      !binaryStatus?.ytDlpAvailable ||
      !isValidHttpUrl(cleanUrl) ||
      cleanUrl === lastAnalyzedUrlRef.current
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      void runAnalyze(cleanUrl);
    }, 450);

    return () => window.clearTimeout(timer);
  }, [url, settings.autoAnalyzeUrl, binaryStatus?.ytDlpAvailable, runAnalyze]);

  const handlePaste = useCallback(async () => {
    const text = await window.api.readClipboard();
    const trimmed = text.trim();
    if (!trimmed) return;

    setAnalyzeError(null);

    if (!isValidHttpUrl(trimmed)) {
      toast.add({
        title: "Invalid URL",
        description: "The clipboard doesn't contain a valid http(s) link.",
        type: "error",
      });
      return;
    }

    const recentMetadata = metadataHistory.find(
      (entry) => entry.webpageUrl === trimmed,
    );
    setUrl(trimmed);
    if (libraryOpen) {
      setLibraryMetadataOpen(true);
    }
    if (recentMetadata) {
      analyzeRequestIdRef.current += 1;
      lastAnalyzedUrlRef.current = trimmed;
      setMetadata(recentMetadata);
      setAnalyzeError(null);
      setAnalyzing(false);
      setDownloadPlaylist(recentMetadata.isPlaylist);
      setSelectedSubtitleTracks((current) =>
        defaultSubtitleSelection(recentMetadata.subtitleTracks, current),
      );
      return;
    }

    if (metadata && trimmed !== metadata.webpageUrl) {
      setMetadata(null);
    }

    if (
      settings.autoAnalyzeUrl &&
      binaryStatus?.ytDlpAvailable &&
      trimmed !== lastAnalyzedUrlRef.current
    ) {
      void runAnalyze(trimmed);
    }
  }, [
    libraryOpen,
    metadata,
    metadataHistory,
    settings.autoAnalyzeUrl,
    binaryStatus?.ytDlpAvailable,
    runAnalyze,
  ]);

  const handleAnalyze = async (targetUrl?: string) => {
    const cleanUrl = (targetUrl ?? url).trim();
    if (!cleanUrl || !binaryStatus?.ytDlpAvailable) return;
    await runAnalyze(cleanUrl);
  };

  const handleOpenMedia = async () => {
    const filePath = await window.api.pickPlayerMedia();
    if (filePath) {
      await window.api.runPlayer(filePath);
    }
  };

  const makeDownloadItem = (
    cleanUrl: string,
    itemMetadata: VideoMetadata | null,
    overrideFileName?: string,
  ): DownloadItem => {
    const trimmedFileName = overrideFileName?.trim() || undefined;
    const id = crypto.randomUUID();
    const options: DownloadOptions = {
      mode,
      videoQuality,
      videoFormat,
      audioFormat,
      audioQuality,
      outputDir: settings.outputDir,
      // Per-domain overrides are resolved against the default folder when the item is created.
      embedSubtitles,
      subtitleTracks:
        itemMetadata?.subtitleTracks.filter((track) =>
          selectedSubtitleTracks.includes(subtitleTrackKey(track)),
        ) ?? [],
      embedThumbnail,
      embedMetadata,
      sponsorBlock,
      downloadPlaylist,
      ...(trimmedFileName ? { customFileName: trimmedFileName } : {}),
    };

    const newItem: DownloadItem = {
      id,
      url: cleanUrl,
      title: trimmedFileName || itemMetadata?.title || cleanUrl,
      thumbnail: itemMetadata?.isPlaylist
        ? itemMetadata.playlistEntries?.[0]?.thumbnail ||
          itemMetadata.thumbnail ||
          null
        : itemMetadata?.thumbnail || null,
      playlistEntries: itemMetadata?.playlistEntries,
      uploader: itemMetadata?.uploader || "Direct URL",
      status: "queued",
      progress: 0,
      speed: "",
      eta: "",
      totalSize: "",
      outputDir: settings.outputDir,
      filePath: null,
      options,
      error: null,
      logs: [],
      createdAt: Date.now(),
    };

    return newItem;
  };

  const saveCurrentToQueue = () => {
    const cleanUrl = url.trim();
    if (!cleanUrl || !settings.outputDir) return;
    const alreadyQueued = savedQueue.some((saved) => saved.url === cleanUrl);
    const alreadyDownloading = downloads.some(
      (item) => item.url === cleanUrl && isActiveDownloadStatus(item.status),
    );
    if (alreadyQueued || alreadyDownloading) {
      toast.add({
        title: "Already in queue",
        description: "This item is already queued or currently downloading.",
        type: "warning",
      });
      return;
    }
    const item = makeDownloadItem(cleanUrl, metadata);
    setSavedQueue((prev) => [...prev, item]);
  };

  const launchDownload = async (newItem: DownloadItem, addToList = true) => {
    if (addToList) setDownloads((prev) => [newItem, ...prev]);
    try {
      await window.api.startDownload({
        id: newItem.id,
        url: newItem.url,
        options: newItem.options,
        title: newItem.title,
        thumbnail: newItem.thumbnail,
        uploader: newItem.uploader,
        createdAt: newItem.createdAt,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to start download";
      downloadCompletionWaitersRef.current.get(newItem.id)?.();
      downloadCompletionWaitersRef.current.delete(newItem.id);
      setDownloads((prev) =>
        prev.map((item) =>
          item.id === newItem.id
            ? {
                ...item,
                status: "error",
                speed: "",
                eta: "",
                error: message,
                logs: [...item.logs, message],
              }
            : item,
        ),
      );
    }
  };

  const waitForDownloadCompletion = (id: string) =>
    new Promise<void>((resolve) => {
      if (terminalDownloadIdsRef.current.has(id)) {
        resolve();
        return;
      }
      downloadCompletionWaitersRef.current.set(id, resolve);
    });

  const handleStartDownload = async () => {
    if (savedQueue.length > 0) {
      const queue = savedQueue;
      setSavedQueue([]);
      setDownloadBatches((prev) => [
        { id: crypto.randomUUID(), itemIds: queue.map((item) => item.id) },
        ...prev,
      ]);
      setDownloads((prev) => [...queue, ...prev]);
      for (const item of queue) {
        if (terminalDownloadIdsRef.current.has(item.id)) continue;
        const completed = waitForDownloadCompletion(item.id);
        await launchDownload(item, false);
        await completed;
      }
      return;
    }
    const cleanUrl = url.trim();
    if (!cleanUrl || !settings.outputDir) return;

    if (analyzing || !metadata) {
      setCustomFileName("");
      setConfirmDownloadOpen(true);
      return;
    }

    await launchDownload(makeDownloadItem(cleanUrl, metadata));
  };

  useEffect(() => {
    if (!queueProgressHydrated || autoResumeStartedRef.current) return;
    autoResumeStartedRef.current = true;

    const resumeSavedBatches = async () => {
      for (const batch of downloadBatches) {
        const batchItems = batch.itemIds
          .map((id) => downloads.find((item) => item.id === id))
          .filter((item): item is DownloadItem => Boolean(item));

        for (const item of batchItems) {
          if (
            item.status === "completed" ||
            item.status === "error" ||
            item.status === "cancelled" ||
            terminalDownloadIdsRef.current.has(item.id)
          ) {
            continue;
          }

          const completed = waitForDownloadCompletion(item.id);
          if (!startupActiveDownloadIdsRef.current.has(item.id)) {
            await launchDownload(item, false);
          }
          await completed;
        }
      }
    };

    void resumeSavedBatches();
  }, [queueProgressHydrated, downloadBatches, downloads]);

  const handleConfirmDownload = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nextFileName = customFileName;
    setConfirmDownloadOpen(false);
    setCustomFileName("");
    const cleanUrl = url.trim();
    if (cleanUrl && settings.outputDir) {
      await launchDownload(makeDownloadItem(cleanUrl, metadata, nextFileName));
    }
  };

  const handleCancel = async (id: string) => {
    terminalDownloadIdsRef.current.add(id);
    downloadCompletionWaitersRef.current.get(id)?.();
    downloadCompletionWaitersRef.current.delete(id);
    setDownloads((prev) =>
      prev.map((item) =>
        item.id === id &&
        item.status !== "completed" &&
        item.status !== "error" &&
        item.status !== "cancelled"
          ? {
              ...item,
              status: "cancelled",
              speed: "",
              eta: "",
              logs: [...item.logs, "Cancelled by user."],
            }
          : item,
      ),
    );
    await window.api.cancelDownload(id);
  };

  const handleCancelBatch = async (items: DownloadItem[]) => {
    const activeItems = items.filter((item) =>
      isActiveDownloadStatus(item.status),
    );
    if (activeItems.length === 0) return;
    const targetIds = new Set(activeItems.map((item) => item.id));
    for (const id of targetIds) {
      terminalDownloadIdsRef.current.add(id);
      downloadCompletionWaitersRef.current.get(id)?.();
      downloadCompletionWaitersRef.current.delete(id);
    }
    setDownloads((prev) =>
      prev.map((item) =>
        targetIds.has(item.id) &&
        item.status !== "completed" &&
        item.status !== "error" &&
        item.status !== "cancelled"
          ? {
              ...item,
              status: "cancelled",
              speed: "",
              eta: "",
              logs: [...item.logs, "Cancelled by user."],
            }
          : item,
      ),
    );
    await Promise.all(
      activeItems.map((item) => window.api.cancelDownload(item.id)),
    );
  };

  const retryDownloads = async (items: DownloadItem[]) => {
    if (items.length === 0) return;
    const targetIds = new Set(items.map((item) => item.id));
    for (const id of targetIds) {
      terminalDownloadIdsRef.current.delete(id);
    }
    setDownloads((prev) =>
      prev.map((d) =>
        targetIds.has(d.id)
          ? {
              ...d,
              status: "queued",
              progress: 0,
              speed: "",
              eta: "",
              error: null,
              logs: [],
            }
          : d,
      ),
    );
    for (const item of items) {
      if (terminalDownloadIdsRef.current.has(item.id)) continue;
      const completed = waitForDownloadCompletion(item.id);
      await launchDownload(item, false);
      await completed;
    }
  };

  const handleRetry = (item: DownloadItem) => {
    void retryDownloads([item]);
  };

  const handleRetryFailed = (items: DownloadItem[]) => {
    void retryDownloads(items.filter((item) => item.status === "error"));
  };

  const handleRemove = (id: string) => {
    setDownloads((prev) => prev.filter((item) => item.id !== id));
    setDownloadBatches((prev) =>
      prev
        .map((batch) => ({
          ...batch,
          itemIds: batch.itemIds.filter((itemId) => itemId !== id),
        }))
        .filter((batch) => batch.itemIds.length > 0),
    );
    void window.api.removeDownload(id);
  };

  const handleRemoveBatch = (items: DownloadItem[]) => {
    const targetIds = new Set(items.map((item) => item.id));
    setDownloads((prev) => prev.filter((item) => !targetIds.has(item.id)));
    setDownloadBatches((prev) =>
      prev
        .map((batch) => ({
          ...batch,
          itemIds: batch.itemIds.filter((itemId) => !targetIds.has(itemId)),
        }))
        .filter((batch) => batch.itemIds.length > 0),
    );
    for (const id of targetIds) {
      void window.api.removeDownload(id);
    }
  };

  const handleToggleHidden = (id: string, hidden: boolean) => {
    setDownloads((prev) =>
      prev.map((item) => (item.id === id ? { ...item, hidden } : item)),
    );
    void window.api.setDownloadHidden(id, hidden);
  };

  const handleClearCompleted = () => {
    const removedIds = new Set(
      downloads
        .filter(
          (item) =>
            item.status === "completed" ||
            item.status === "error" ||
            item.status === "cancelled",
        )
        .map((item) => item.id),
    );
    setDownloads((prev) =>
      prev.filter(
        (item) =>
          item.status === "downloading" ||
          item.status === "post-processing" ||
          item.status === "queued",
      ),
    );
    setDownloadBatches((prev) =>
      prev
        .map((batch) => ({
          ...batch,
          itemIds: batch.itemIds.filter((id) => !removedIds.has(id)),
        }))
        .filter((batch) => batch.itemIds.length > 0),
    );
    void window.api.clearFinishedDownloads();
  };

  const hasFinished = downloads.some(
    (d) =>
      d.status === "completed" ||
      d.status === "error" ||
      d.status === "cancelled",
  );

  const hiddenCount =
    downloads.filter((d) => d.hidden).length +
    savedQueue.filter((item) => item.hidden).length;

  const activeDownloadTab: DownloadTab =
    downloadTab === "hidden" && (!showHidden || hiddenCount === 0)
      ? "all"
      : downloadTab;
  const savedQueueAllHidden =
    savedQueue.length > 0 && savedQueue.every((item) => item.hidden);
  const batchedDownloadIds = new Set(
    downloadBatches.flatMap((batch) => batch.itemIds),
  );
  const visibleDownloads = showHidden
    ? downloads
    : downloads.filter((d) => !d.hidden);

  const visibleDownloadBatches = downloadBatches
    .map((batch) => ({
      ...batch,
      items: batch.itemIds
        .map((id) => downloads.find((item) => item.id === id))
        .filter((item): item is DownloadItem => Boolean(item)),
    }))
    .filter((batch) => batch.items.length > 0);

  const activeDownloadCount = downloads.filter((d) =>
    isActiveDownloadStatus(d.status),
  ).length;

  const tabCounts: Record<DownloadTab, number> = {
    all: visibleDownloads.length,
    downloading: visibleDownloads.filter((d) =>
      isActiveDownloadStatus(d.status),
    ).length,
    completed: visibleDownloads.filter((d) => d.status === "completed").length,
    cancelled: visibleDownloads.filter((d) => d.status === "cancelled").length,
    error: visibleDownloads.filter((d) => d.status === "error").length,
    hidden: downloads.filter((d) => d.hidden).length,
  };

  const filteredDownloads =
    activeDownloadTab === "hidden"
      ? downloads.filter((d) => d.hidden)
      : activeDownloadTab === "all"
        ? visibleDownloads
        : activeDownloadTab === "downloading"
          ? visibleDownloads.filter((d) => isActiveDownloadStatus(d.status))
          : visibleDownloads.filter((d) => d.status === activeDownloadTab);
  const individualFilteredDownloads = filteredDownloads.filter(
    (item) => !batchedDownloadIds.has(item.id),
  );

  const activeTabMeta = DOWNLOAD_TABS.find(
    (t) => t.value === activeDownloadTab,
  ) ?? {
    value: "all" as const,
    label: "All",
    emptyLabel: "No downloads yet",
  };
  const currentUrlAlreadyQueued =
    savedQueue.some((item) => item.url === url.trim()) ||
    downloads.some(
      (item) => item.url === url.trim() && isActiveDownloadStatus(item.status),
    );

  // Shorcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.shiftKey || event.metaKey || event.altKey)
        return;

      // Don't hijack typing in form fields
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "Escape" && libraryMetadataOpen) {
        setLibraryMetadataOpen(false);
        return;
      }

      if (event.ctrlKey && event.key.toLowerCase() === "v") {
        event.preventDefault();
        void handlePaste();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handlePaste, libraryMetadataOpen]);

  return (
    <Toaster>
      <div
        className={cn(
          "bg-background text-foreground flex h-screen flex-col overflow-hidden",
          "font-sans",
        )}
      >
        <TitleBar />
        <MainHeader
          binaryStatus={binaryStatus}
          activeDownloadCount={activeDownloadCount}
          onOpenLibrary={() => {
            setLibraryOpen((prev) => !prev);
            setLibraryMetadataOpen(false);
          }}
          onOpenMedia={() => void handleOpenMedia()}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {libraryOpen ? (
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
            {libraryMetadataOpen && (metadata || analyzing || analyzeError) && (
              <div className="pointer-events-none fixed inset-x-0 top-14 z-50 flex justify-center px-6">
                <div className="animate-in fade-in-0 slide-in-from-top-4 pointer-events-auto relative w-full max-w-2xl duration-300 ease-out">
                  <Button
                    variant="outline"
                    size="icon-xs"
                    className="bg-background/90! absolute -top-2.5 -right-2.5 z-10 rounded-full shadow-sm"
                    aria-label="Close metadata preview"
                    onClick={() => setLibraryMetadataOpen(false)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                  {analyzeError && (
                    <p className="text-destructive bg-background/95 border-destructive/30 rounded-xl border px-4 py-3 pr-9 font-mono text-xs shadow-lg backdrop-blur-sm">
                      {analyzeError}
                    </p>
                  )}
                  {metadata && (
                    <div className="bg-background/95 rounded-xl shadow-lg backdrop-blur-sm">
                      <MetadataPreview
                        metadata={metadata}
                        onSave={saveCurrentToQueue}
                        onDownload={async () => {
                          const cleanUrl = url.trim();
                          if (!cleanUrl || !settings.outputDir) return;
                          await launchDownload(
                            makeDownloadItem(cleanUrl, metadata),
                          );
                        }}
                        alreadySaved={currentUrlAlreadyQueued}
                        selectedSubtitleTracks={selectedSubtitleTracks}
                        onSelectedSubtitleTracksChange={
                          setSelectedSubtitleTracks
                        }
                      />
                    </div>
                  )}
                  {analyzing && !metadata && (
                    <div
                      className="bg-background/95 flex gap-4 rounded-xl border p-3.5 shadow-lg backdrop-blur-sm"
                      aria-label="Loading metadata"
                    >
                      <Skeleton className="h-28 w-full shrink-0 rounded-lg sm:w-48" />
                      <div className="min-w-0 flex-1 space-y-2 py-1 pr-6">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/3" />
                        <Skeleton className="mt-3 h-3 w-1/2" />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
            <LibraryView
              onBack={() => {
                setLibraryOpen(false);
                setLibraryMetadataOpen(false);
              }}
            />
          </div>
        ) : (
          <ScrollArea className="min-h-0 flex-1">
            <main className="mx-auto w-full max-w-5xl space-y-6 px-6 py-6">
              {/* Missing yt-dlp alert */}
              {binaryStatus && !binaryStatus.ytDlpAvailable && (
                <div className="border-destructive/40 bg-destructive/10 flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="text-destructive h-5 w-5 shrink-0" />
                    <div>
                      <p className="text-destructive font-medium">
                        yt-dlp was not found on your system
                      </p>
                      <p className="text-muted-foreground text-xs">
                        Install yt-dlp (e.g.{" "}
                        <code className="font-mono">
                          winget install yt-dlp.yt-dlp
                        </code>
                        ) or set its path in Settings.
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSettingsOpen(true)}
                  >
                    Configure
                  </Button>
                </div>
              )}

              <Composer
                url={url}
                onUrlChange={(nextUrl) => {
                  const trimmed = nextUrl.trim();
                  setUrl(nextUrl);
                  if (!trimmed) {
                    analyzeRequestIdRef.current += 1;
                    lastAnalyzedUrlRef.current = null;
                    setAnalyzing(false);
                    setAnalyzeError(null);
                    setMetadata(null);
                  } else if (trimmed !== lastAnalyzedUrlRef.current) {
                    setAnalyzeError(null);
                    if (metadata && trimmed !== metadata.webpageUrl)
                      setMetadata(null);
                  }
                }}
                onAnalyze={() => void handleAnalyze()}
                onPaste={() => void handlePaste()}
                analyzing={analyzing}
                canAnalyze={Boolean(binaryStatus?.ytDlpAvailable)}
                metadataHistory={metadataHistory}
                onSelectHistoryItem={handleSelectMetadataHistory}
                onDeleteHistoryItem={handleDeleteMetadataHistory}
                mode={mode}
                onModeChange={setMode}
                videoQuality={videoQuality}
                onVideoQualityChange={handleVideoQualityChange}
                videoFormat={videoFormat}
                onVideoFormatChange={setVideoFormat}
                audioFormat={audioFormat}
                onAudioFormatChange={setAudioFormat}
                audioQuality={audioQuality}
                onAudioQualityChange={setAudioQuality}
                embedThumbnail={embedThumbnail}
                onEmbedThumbnailChange={setEmbedThumbnail}
                embedMetadata={embedMetadata}
                onEmbedMetadataChange={setEmbedMetadata}
                embedSubtitles={embedSubtitles}
                onEmbedSubtitlesChange={setEmbedSubtitles}
                sponsorBlock={sponsorBlock}
                onSponsorBlockChange={setSponsorBlock}
                downloadPlaylist={downloadPlaylist}
                onDownloadPlaylistChange={(enabled) => {
                  setDownloadPlaylist(enabled);
                  const cleanUrl = url.trim();
                  if (
                    cleanUrl &&
                    hasPlaylistSearchParam(cleanUrl) &&
                    binaryStatus?.ytDlpAvailable &&
                    isValidHttpUrl(cleanUrl)
                  ) {
                    void runAnalyze(cleanUrl, enabled);
                  }
                }}
              />

              {analyzeError && (
                <p className="text-destructive bg-destructive/10 rounded-md px-3 py-2 font-mono text-xs">
                  {analyzeError}
                </p>
              )}

              {/* Metadata Preview */}
              {metadata && (
                <MetadataPreview
                  metadata={metadata}
                  onSave={saveCurrentToQueue}
                  onDownload={async () => {
                    const cleanUrl = url.trim();
                    if (!cleanUrl || !settings.outputDir) return;
                    await launchDownload(makeDownloadItem(cleanUrl, metadata));
                  }}
                  alreadySaved={currentUrlAlreadyQueued}
                  selectedSubtitleTracks={selectedSubtitleTracks}
                  onSelectedSubtitleTracksChange={setSelectedSubtitleTracks}
                />
              )}
              {analyzing && !metadata && (
                <div
                  className="bg-muted/30 flex gap-4 rounded-xl border p-3.5"
                  aria-label="Loading metadata"
                >
                  <Skeleton className="h-28 w-full shrink-0 rounded-lg sm:w-48" />
                  <div className="min-w-0 flex-1 space-y-2 py-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/3" />
                    <Skeleton className="mt-3 h-3 w-1/2" />
                  </div>
                </div>
              )}
              <DownloaderSavedQueue
                savedQueue={savedQueue}
                savedQueueAllHidden={savedQueueAllHidden}
                showHidden={showHidden}
                onShowHiddenChange={setShowHidden}
                onSavedQueueChange={setSavedQueue}
                collapsed={savedQueueCollapsed}
                onCollapsedChange={setSavedQueueCollapsed}
                onDownloadQueue={handleStartDownload}
                canDownload={Boolean(binaryStatus?.ytDlpAvailable)}
              />

              <DownloadsSection
                downloads={downloads}
                visibleDownloads={visibleDownloads}
                visibleDownloadBatches={visibleDownloadBatches}
                individualFilteredDownloads={individualFilteredDownloads}
                tabCounts={tabCounts}
                downloadTab={activeDownloadTab}
                setDownloadTab={setDownloadTab}
                activeTabMeta={activeTabMeta}
                hiddenCount={hiddenCount}
                showHidden={showHidden}
                setShowHidden={setShowHidden}
                hasFinished={hasFinished}
                handleClearCompleted={handleClearCompleted}
                expandedBatchLogs={expandedBatchLogs}
                setExpandedBatchLogs={setExpandedBatchLogs}
                collapsedBatchItems={collapsedBatchItems}
                setCollapsedBatchItems={setCollapsedBatchItems}
                handleToggleHidden={handleToggleHidden}
                handleCancel={handleCancel}
                handleCancelBatch={handleCancelBatch}
                handleRetry={handleRetry}
                handleRetryFailed={handleRetryFailed}
                handleRemove={handleRemove}
                handleRemoveBatch={handleRemoveBatch}
              />
            </main>
          </ScrollArea>
        )}

        <SettingsDialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          settings={settings}
          binaryStatus={binaryStatus}
          onSave={handleSaveSettings}
          onRecheckBinaries={handleRecheckBinaries}
        />

        <ConfirmDownloadDialog
          open={confirmDownloadOpen}
          onOpenChange={setConfirmDownloadOpen}
          analyzing={analyzing}
          customFileName={customFileName}
          onCustomFileNameChange={setCustomFileName}
          onSubmit={handleConfirmDownload}
        />

        <ActiveDownloadsPopup
          downloads={downloads.filter((d) => isActiveDownloadStatus(d.status))}
          savedQueue={savedQueue}
          onSavedQueueChange={setSavedQueue}
          onDownloadQueue={handleStartDownload}
          canDownload={Boolean(binaryStatus?.ytDlpAvailable)}
        />
      </div>
    </Toaster>
  );
}
