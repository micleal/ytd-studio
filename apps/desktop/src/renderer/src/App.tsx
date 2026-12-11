import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ClipboardPaste,
  Download,
  Eye,
  EyeOff,
  Film,
  FolderOpen,
  Loader2,
  Music,
  Search,
  Settings,
  AlertTriangle,
  CheckCircle2,
  ListVideo,
  Sparkles,
} from "lucide-react";
import type {
  AppSettings,
  AudioFormat,
  AudioQuality,
  BinaryStatus,
  DownloadItem,
  DownloadMode,
  DownloadOptions,
  VideoFormat,
  VideoMetadata,
  VideoQuality,
} from "@ytd/shared";
import { Button } from "@ytd/ui/components/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@ytd/ui/components/card";
import { Input } from "@ytd/ui/components/input";
import { Badge } from "@ytd/ui/components/badge";
import { Label } from "@ytd/ui/components/label";
import { Switch } from "@ytd/ui/components/switch";
import { Tabs, TabsList, TabsTrigger } from "@ytd/ui/components/tabs";
import { ScrollArea } from "@ytd/ui/components/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ytd/ui/components/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@ytd/ui/components/dialog";
import { SettingsDialog } from "@/components/SettingsDialog";
import { DownloadCard } from "@/components/DownloadCard";
import { TitleBar } from "@/components/TitleBar";
import { formatDuration, formatViews } from "@/lib/utils";
import { MetadataPreviewCard } from "./components/MetadataPreviewCard";

const VIDEO_QUALITY_ITEMS: ReadonlyArray<{
  value: VideoQuality;
  label: string;
}> = [
  { value: "best", label: "Best Available" },
  { value: "2160", label: "4K (2160p)" },
  { value: "1440", label: "1440p (QHD)" },
  { value: "1080", label: "1080p (Full HD)" },
  { value: "720", label: "720p (HD)" },
  { value: "480", label: "480p (SD)" },
  { value: "360", label: "360p" },
];

const VIDEO_FORMAT_ITEMS: ReadonlyArray<{ value: VideoFormat; label: string }> =
  [
    { value: "mp4", label: "MP4 (Most Compatible)" },
    { value: "mkv", label: "MKV (Best Quality)" },
    { value: "webm", label: "WebM" },
  ];

const AUDIO_FORMAT_ITEMS: ReadonlyArray<{ value: AudioFormat; label: string }> =
  [
    { value: "mp3", label: "MP3" },
    { value: "m4a", label: "M4A (AAC)" },
    { value: "opus", label: "Opus" },
    { value: "flac", label: "FLAC (Lossless)" },
    { value: "wav", label: "WAV" },
  ];

const AUDIO_QUALITY_ITEMS: ReadonlyArray<{
  value: AudioQuality;
  label: string;
}> = [
  { value: "0", label: "Best Available" },
  { value: "320K", label: "320 kbps" },
  { value: "192K", label: "192 kbps" },
  { value: "128K", label: "128 kbps" },
];

type DownloadTab = "all" | "downloading" | "completed" | "cancelled" | "error";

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

export default function App() {
  const [settings, setSettings] = useState<AppSettings>({
    outputDir: "",
    ytDlpPath: "yt-dlp",
    ffmpegPath: "ffmpeg",
    cookiesFromBrowser: "none",
    theme: "dark",
    saveDownloadHistory: true,
    autoAnalyzeUrl: true,
    closeToTaskbar: false,
  });
  const [binaryStatus, setBinaryStatus] = useState<BinaryStatus | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmDownloadOpen, setConfirmDownloadOpen] = useState(false);
  const [customFileName, setCustomFileName] = useState("");

  // Composer state
  const [url, setUrl] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);

  const [mode, setMode] = useState<DownloadMode>("video");
  const [videoQuality, setVideoQuality] = useState<VideoQuality>("1080");
  const [videoFormat, setVideoFormat] = useState<VideoFormat>("mp4");
  const [audioFormat, setAudioFormat] = useState<AudioFormat>("mp3");
  const [audioQuality, setAudioQuality] = useState<AudioQuality>("0");
  const [embedSubtitles, setEmbedSubtitles] = useState(false);
  const [embedThumbnail, setEmbedThumbnail] = useState(true);
  const [embedMetadata, setEmbedMetadata] = useState(true);
  const [sponsorBlock, setSponsorBlock] = useState(false);
  const [downloadPlaylist, setDownloadPlaylist] = useState(false);

  // Downloads list
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [showHidden, setShowHidden] = useState(false);
  const [downloadTab, setDownloadTab] = useState<DownloadTab>("all");
  const [historyHydrated, setHistoryHydrated] = useState(false);
  const lastSavedFinishedRef = useRef<DownloadItem[]>([]);
  const analyzeRequestIdRef = useRef(0);
  const lastAnalyzedUrlRef = useRef<string | null>(null);

  // Apply theme
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = (themeMode: AppSettings["theme"]) => {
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
    };
    applyTheme(settings.theme);
  }, [settings.theme]);

  // Initial load & IPC progress listener
  useEffect(() => {
    const init = async () => {
      const [loadedSettings, binaries, loadedHistory] = await Promise.all([
        window.api.getSettings(),
        window.api.checkBinaries(),
        window.api.getHistory(),
      ]);
      setSettings(loadedSettings);
      setBinaryStatus(binaries);
      if (loadedSettings.saveDownloadHistory && loadedHistory.length > 0) {
        lastSavedFinishedRef.current = loadedHistory;
        setDownloads(loadedHistory);
      }
      setHistoryHydrated(true);
    };
    init();

    const unsubscribe = window.api.onDownloadProgress((event) => {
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
            status: event.status ?? item.status,
            progress: event.progress ?? item.progress,
            speed: event.speed !== undefined ? event.speed : item.speed,
            eta: event.eta !== undefined ? event.eta : item.eta,
            totalSize:
              event.totalSize !== undefined ? event.totalSize : item.totalSize,
            filePath:
              event.filePath !== undefined ? event.filePath : item.filePath,
            error: event.error !== undefined ? event.error : item.error,
            logs: event.logLine
              ? [...item.logs.slice(-150), event.logLine]
              : item.logs,
          };
        }),
      );
    });

    const unsubscribeOpenSettings = window.api.onOpenSettings(() => {
      setSettingsOpen(true);
    });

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

    return () => {
      unsubscribe();
      unsubscribeOpenSettings();
      unsubscribeReset();
    };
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

  const runAnalyze = useCallback(async (cleanUrl: string) => {
    const requestId = ++analyzeRequestIdRef.current;
    lastAnalyzedUrlRef.current = cleanUrl;
    setAnalyzing(true);
    setAnalyzeError(null);
    setMetadata(null);

    try {
      const info = await window.api.fetchMetadata(cleanUrl);
      if (analyzeRequestIdRef.current !== requestId) return;
      setMetadata(info);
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
  }, []);

  // Auto-analyze valid URLs when enabled
  useEffect(() => {
    const cleanUrl = url.trim();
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

  const handlePaste = async () => {
    const text = await window.api.readClipboard();
    if (text) {
      const trimmed = text.trim();
      setUrl(trimmed);
      setAnalyzeError(null);
      if (metadata && trimmed !== metadata.webpageUrl) {
        setMetadata(null);
      }
      if (
        settings.autoAnalyzeUrl &&
        binaryStatus?.ytDlpAvailable &&
        isValidHttpUrl(trimmed) &&
        trimmed !== lastAnalyzedUrlRef.current
      ) {
        void runAnalyze(trimmed);
      }
    }
  };

  const handleAnalyze = async (targetUrl?: string) => {
    const cleanUrl = (targetUrl ?? url).trim();
    if (!cleanUrl || !binaryStatus?.ytDlpAvailable) return;
    await runAnalyze(cleanUrl);
  };

  const handleBrowseOutputDir = async () => {
    const dir = await window.api.selectDirectory();
    if (dir) {
      await handleSaveSettings({ outputDir: dir });
    }
  };

  const startDownload = async (overrideFileName?: string) => {
    const cleanUrl = url.trim();
    if (!cleanUrl || !settings.outputDir) return;

    const trimmedFileName = overrideFileName?.trim() || undefined;
    const id = crypto.randomUUID();
    const options: DownloadOptions = {
      mode,
      videoQuality,
      videoFormat,
      audioFormat,
      audioQuality,
      outputDir: settings.outputDir,
      embedSubtitles,
      embedThumbnail,
      embedMetadata,
      sponsorBlock,
      downloadPlaylist,
      ...(trimmedFileName ? { customFileName: trimmedFileName } : {}),
    };

    const newItem: DownloadItem = {
      id,
      url: cleanUrl,
      title: trimmedFileName || metadata?.title || cleanUrl,
      thumbnail: metadata?.thumbnail || null,
      uploader: metadata?.uploader || "Direct URL",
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

    setDownloads((prev) => [newItem, ...prev]);
    try {
      await window.api.startDownload({
        id,
        url: cleanUrl,
        options,
        title: newItem.title,
        thumbnail: newItem.thumbnail,
        uploader: newItem.uploader,
        createdAt: newItem.createdAt,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to start download";
      setDownloads((prev) =>
        prev.map((item) =>
          item.id === id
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

  const handleStartDownload = async () => {
    const cleanUrl = url.trim();
    if (!cleanUrl || !settings.outputDir) return;

    if (analyzing || !metadata) {
      setCustomFileName("");
      setConfirmDownloadOpen(true);
      return;
    }

    await startDownload();
  };

  const handleConfirmDownload = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nextFileName = customFileName;
    setConfirmDownloadOpen(false);
    setCustomFileName("");
    await startDownload(nextFileName);
  };

  const handleCancel = async (id: string) => {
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

  const handleRetry = async (item: DownloadItem) => {
    setDownloads((prev) =>
      prev.map((d) =>
        d.id === item.id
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
    try {
      await window.api.startDownload({
        id: item.id,
        url: item.url,
        options: item.options,
        title: item.title,
        thumbnail: item.thumbnail,
        uploader: item.uploader,
        createdAt: item.createdAt,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to restart download";
      setDownloads((prev) =>
        prev.map((d) =>
          d.id === item.id
            ? {
                ...d,
                status: "error",
                speed: "",
                eta: "",
                error: message,
                logs: [...d.logs, message],
              }
            : d,
        ),
      );
    }
  };

  const handleRemove = (id: string) => {
    setDownloads((prev) => prev.filter((item) => item.id !== id));
    void window.api.removeDownload(id);
  };

  const handleToggleHidden = (id: string, hidden: boolean) => {
    setDownloads((prev) =>
      prev.map((item) => (item.id === id ? { ...item, hidden } : item)),
    );
    void window.api.setDownloadHidden(id, hidden);
  };

  const handleClearCompleted = () => {
    setDownloads((prev) =>
      prev.filter(
        (item) =>
          item.status === "downloading" ||
          item.status === "post-processing" ||
          item.status === "queued",
      ),
    );
    void window.api.clearFinishedDownloads();
  };

  const hasFinished = downloads.some(
    (d) =>
      d.status === "completed" ||
      d.status === "error" ||
      d.status === "cancelled",
  );

  const hiddenCount = downloads.filter((d) => d.hidden).length;
  const visibleDownloads = showHidden
    ? downloads
    : downloads.filter((d) => !d.hidden);

  const tabCounts: Record<DownloadTab, number> = {
    all: visibleDownloads.length,
    downloading: visibleDownloads.filter((d) =>
      isActiveDownloadStatus(d.status),
    ).length,
    completed: visibleDownloads.filter((d) => d.status === "completed").length,
    cancelled: visibleDownloads.filter((d) => d.status === "cancelled").length,
    error: visibleDownloads.filter((d) => d.status === "error").length,
  };

  const filteredDownloads =
    downloadTab === "all"
      ? visibleDownloads
      : downloadTab === "downloading"
        ? visibleDownloads.filter((d) => isActiveDownloadStatus(d.status))
        : visibleDownloads.filter((d) => d.status === downloadTab);

  const activeTabMeta =
    DOWNLOAD_TABS.find((t) => t.value === downloadTab) ?? DOWNLOAD_TABS[0];

  return (
    <div className="h-screen overflow-hidden bg-background text-foreground flex flex-col">
      <TitleBar />
      {/* Header */}
      <header className="shrink-0 z-20 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <Download className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight leading-none">
                YTD Studio
              </h1>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Media downloader without the terminal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {binaryStatus && (
              <div className="hidden sm:flex items-center gap-1.5 mr-1">
                <Badge
                  variant={
                    binaryStatus.ytDlpAvailable ? "success" : "destructive"
                  }
                >
                  {binaryStatus.ytDlpAvailable ? (
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                  ) : (
                    <AlertTriangle className="h-3 w-3 mr-1" />
                  )}
                  yt-dlp
                </Badge>
                <Badge
                  variant={binaryStatus.ffmpegAvailable ? "success" : "warning"}
                >
                  {binaryStatus.ffmpegAvailable ? (
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                  ) : (
                    <AlertTriangle className="h-3 w-3 mr-1" />
                  )}
                  FFmpeg
                </Badge>
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings className="h-4 w-4 mr-1.5" />
              Settings
            </Button>
          </div>
        </div>
      </header>

      <ScrollArea className="flex-1 min-h-0">
        <main className="mx-auto w-full max-w-5xl space-y-6 px-6 py-6">
          {/* Missing yt-dlp alert */}
          {binaryStatus && !binaryStatus.ytDlpAvailable && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
                <div>
                  <p className="font-medium text-destructive">
                    yt-dlp was not found on your system
                  </p>
                  <p className="text-xs text-muted-foreground">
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

          {/* Composer Card */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base">New Download</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* URL Bar */}
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    value={url}
                    onChange={(e) => {
                      const nextUrl = e.target.value;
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
                        if (metadata && trimmed !== metadata.webpageUrl) {
                          setMetadata(null);
                        }
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAnalyze();
                    }}
                    placeholder="Paste a YouTube, Twitch, Vimeo, or any yt-dlp supported URL..."
                    className="h-10 pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-0.5 h-9 w-9 text-muted-foreground"
                    onClick={handlePaste}
                    title="Paste from clipboard"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  className="h-10 px-4"
                  onClick={() => handleAnalyze()}
                  disabled={
                    !url.trim() || analyzing || !binaryStatus?.ytDlpAvailable
                  }
                >
                  {analyzing ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                  ) : (
                    <Search className="h-4 w-4 mr-1.5" />
                  )}
                  Analyze
                </Button>
              </div>

              {analyzeError && (
                <p className="text-xs text-destructive bg-destructive/10 rounded-md px-3 py-2 font-mono">
                  {analyzeError}
                </p>
              )}

              {/* Metadata Preview */}
              {metadata && <MetadataPreviewCard metadata={metadata} />}

              {/* Format & Quality Controls */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Mode</Label>
                  <Tabs
                    value={mode}
                    onValueChange={(v) => setMode(v as DownloadMode)}
                  >
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="video">
                        <Film className="h-3.5 w-3.5 mr-1.5" />
                        Video
                      </TabsTrigger>
                      <TabsTrigger value="audio">
                        <Music className="h-3.5 w-3.5 mr-1.5" />
                        Audio
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>

                {mode === "video" ? (
                  <>
                    <div className="space-y-2">
                      <Label>Quality</Label>
                      <Select
                        items={VIDEO_QUALITY_ITEMS}
                        value={videoQuality}
                        onValueChange={(v) => {
                          if (v) setVideoQuality(v as VideoQuality);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {VIDEO_QUALITY_ITEMS.map(({ value: val, label }) => (
                            <SelectItem key={val} value={val}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>Container Format</Label>
                      <Select
                        items={VIDEO_FORMAT_ITEMS}
                        value={videoFormat}
                        onValueChange={(v) => {
                          if (v) setVideoFormat(v as VideoFormat);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {VIDEO_FORMAT_ITEMS.map(({ value: val, label }) => (
                            <SelectItem key={val} value={val}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label>Audio Format</Label>
                      <Select
                        items={AUDIO_FORMAT_ITEMS}
                        value={audioFormat}
                        onValueChange={(v) => {
                          if (v) setAudioFormat(v as AudioFormat);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {AUDIO_FORMAT_ITEMS.map(({ value: val, label }) => (
                            <SelectItem key={val} value={val}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>Audio Quality</Label>
                      <Select
                        items={AUDIO_QUALITY_ITEMS}
                        value={audioQuality}
                        onValueChange={(v) => {
                          if (v) setAudioQuality(v as AudioQuality);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {AUDIO_QUALITY_ITEMS.map(({ value: val, label }) => (
                            <SelectItem key={val} value={val}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}
              </div>

              {/* Extra Options */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border bg-muted/20 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Switch
                    id="embed-thumb"
                    checked={embedThumbnail}
                    onCheckedChange={setEmbedThumbnail}
                  />
                  <Label
                    htmlFor="embed-thumb"
                    className="text-xs font-normal cursor-pointer"
                  >
                    Embed Thumbnail
                  </Label>
                </div>

                <div className="flex items-center gap-2">
                  <Switch
                    id="embed-meta"
                    checked={embedMetadata}
                    onCheckedChange={setEmbedMetadata}
                  />
                  <Label
                    htmlFor="embed-meta"
                    className="text-xs font-normal cursor-pointer"
                  >
                    Embed Metadata
                  </Label>
                </div>

                {mode === "video" && (
                  <div className="flex items-center gap-2">
                    <Switch
                      id="embed-subs"
                      checked={embedSubtitles}
                      onCheckedChange={setEmbedSubtitles}
                    />
                    <Label
                      htmlFor="embed-subs"
                      className="text-xs font-normal cursor-pointer"
                    >
                      Embed Subtitles
                    </Label>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <Switch
                    id="sponsorblock"
                    checked={sponsorBlock}
                    onCheckedChange={setSponsorBlock}
                  />
                  <Label
                    htmlFor="sponsorblock"
                    className="text-xs font-normal cursor-pointer"
                  >
                    SponsorBlock
                  </Label>
                </div>

                <div className="flex items-center gap-2">
                  <Switch
                    id="playlist-toggle"
                    checked={downloadPlaylist}
                    onCheckedChange={setDownloadPlaylist}
                  />
                  <Label
                    htmlFor="playlist-toggle"
                    className="text-xs font-normal cursor-pointer"
                  >
                    Download Playlist
                  </Label>
                </div>
              </div>

              {/* Destination & Primary Action */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleBrowseOutputDir}
                    className="shrink-0"
                  >
                    <FolderOpen className="h-4 w-4 mr-1.5" />
                    Save To
                  </Button>
                  <span
                    className="truncate text-xs text-muted-foreground font-mono"
                    title={settings.outputDir}
                  >
                    {settings.outputDir || "Loading..."}
                  </span>
                </div>

                <Button
                  type="button"
                  size="lg"
                  onClick={handleStartDownload}
                  disabled={!url.trim() || !binaryStatus?.ytDlpAvailable}
                  className="shrink-0"
                >
                  <Download className="h-4 w-4 mr-1.5" />
                  Download Now
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Downloads Queue */}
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
                {hasFinished && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleClearCompleted}
                  >
                    Clear Finished
                  </Button>
                )}
              </div>
            </div>

            <Tabs
              value={downloadTab}
              onValueChange={(value) => setDownloadTab(value as DownloadTab)}
            >
              <TabsList className="grid w-full grid-cols-5 sm:w-auto sm:inline-flex">
                {DOWNLOAD_TABS.map((tab) => (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    className="gap-1.5"
                  >
                    <span>{tab.label}</span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {tabCounts[tab.value]}
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            {filteredDownloads.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
                <Sparkles className="h-8 w-8 text-muted-foreground/50 mb-3" />
                <p className="text-sm font-medium">
                  {downloadTab === "all" && downloads.length > 0 && !showHidden
                    ? "All downloads are hidden"
                    : activeTabMeta.emptyLabel}
                </p>
                {downloadTab === "all" && downloads.length === 0 && (
                  <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                    Paste any video or audio URL above, pick your preferred
                    quality, and hit Download Now.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredDownloads.map((item) => (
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
            )}
          </section>
        </main>
      </ScrollArea>

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        binaryStatus={binaryStatus}
        onSave={handleSaveSettings}
        onRecheckBinaries={handleRecheckBinaries}
      />

      <Dialog open={confirmDownloadOpen} onOpenChange={setConfirmDownloadOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
              {analyzing
                ? "Metadata is still loading"
                : "Start download without metadata?"}
            </DialogTitle>
            <DialogDescription>
              {analyzing
                ? "Metadata is still being fetched for this URL. You can wait for it to finish, or start the download now."
                : "Metadata has not been fetched for this URL yet. You can cancel to analyze it first, or start the download now."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmDownload} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="custom-file-name">File Name (optional)</Label>
              <Input
                id="custom-file-name"
                value={customFileName}
                onChange={(e) => setCustomFileName(e.target.value)}
                placeholder="Leave blank to use the video's default title"
                autoFocus
              />
              <p className="text-[11px] text-muted-foreground">
                The file extension is added automatically based on the selected
                format.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDownloadOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">
                <Download className="h-4 w-4 mr-1.5" />
                Start Download
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
