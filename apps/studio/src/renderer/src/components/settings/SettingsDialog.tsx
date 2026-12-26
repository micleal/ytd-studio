import type { ComboboxOption } from "@ytd/ui/components/combobox";
import { useEffect, useRef, useState } from "react";
import {
  FolderOpen,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  X,
  Download,
  Settings2,
  Palette,
  Smartphone,
  SlidersHorizontal,
  Bug,
} from "lucide-react";
import type {
  AppSettings,
  BinaryStatus,
  CookiesBrowser,
  ThemeMode,
  YtDlpCheckInterval,
} from "@ytd/shared";
import { Dialog, DialogClose, DialogContent } from "@ytd/ui/components/dialog";
import { Button } from "@ytd/ui/components/button";
import { ScrollArea } from "@ytd/ui/components/scroll-area";
import { Input } from "@ytd/ui/components/input";
import { Label } from "@ytd/ui/components/label";
import { Switch } from "@ytd/ui/components/switch";
import { Combobox } from "@ytd/ui/components/combobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ytd/ui/components/select";
import { TypographySettings } from "./TypographSettings";
import { SettingsResetButton } from "./SettingsResetButton";
import { PhonePairingCard } from "./PhonePairingCard";
import { ConnectedDevicesCard } from "./ConnectedDevicesCard";
import { DebugSettings } from "./DebugSettings";
import { cn } from "@ytd/ui";

const BROWSER_COOKIE_OPTIONS: ComboboxOption[] = [
  { value: "none", label: "None (do not use browser cookies)" },
  { value: "chrome", label: "Google Chrome" },
  { value: "edge", label: "Microsoft Edge" },
  { value: "firefox", label: "Mozilla Firefox" },
  { value: "zen", label: "Zen Browser" },
  { value: "brave", label: "Brave" },
  { value: "helium", label: "Helium Browser" },
  { value: "opera", label: "Opera" },
  { value: "vivaldi", label: "Vivaldi" },
  { value: "chromium", label: "Chromium" },
  { value: "safari", label: "Safari" },
  { value: "whale", label: "Naver Whale" },
];

const THEME_ITEMS: Record<ThemeMode, string> = {
  dark: "Dark",
  light: "Light",
  system: "System",
};

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: AppSettings;
  binaryStatus: BinaryStatus | null;
  onSave: (next: Partial<AppSettings>) => Promise<void>;
  onRecheckBinaries: () => Promise<void>;
}

interface SettingsPanelProps {
  settings: AppSettings;
  binaryStatus: BinaryStatus | null;
  onSave: (next: Partial<AppSettings>) => Promise<void>;
  onRecheckBinaries: () => Promise<void>;
  onClose?: () => void;
  onReset?: (updated: AppSettings) => void | Promise<void>;
  asWindow?: boolean;
}

export function SettingsPanel({
  settings,
  binaryStatus,
  onSave,
  onRecheckBinaries,
  onClose,
  onReset,
  asWindow = false,
}: SettingsPanelProps) {
  const [resetVersion, setResetVersion] = useState(0);

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden",
        asWindow && " h-screen select-none bg-background text-foreground",
      )}
    >
      <div
        className={cn(
          "flex shrink-0 flex-row items-center justify-between border-b px-6 py-4",
          asWindow && "app-drag",
        )}
      >
        <h2 className="text-base leading-none font-medium">Settings</h2>
        <div
          className={cn(
            "flex items-center justify-center gap-2",
            asWindow && "app-no-drag",
          )}
        >
          {/* cn("flex flex-col overflow-hidden", asWindow && " h-screen select-none bg-background text-foreground") */}
          <SettingsResetButton
            onReset={async (updated) => {
              if (onReset) {
                await onReset(updated);
              } else {
                await onSave(updated);
              }
              setResetVersion((version) => version + 1);
            }}
          />
          {asWindow ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Close"
              title="Close"
              onClick={onClose}
            >
              <X />
            </Button>
          ) : (
            <DialogClose
              render={
                <Button variant="ghost" size="icon-sm" aria-label="Close" />
              }
            >
              <X />
            </DialogClose>
          )}
        </div>
      </div>
      <SettingsForm
        key={resetVersion}
        settings={settings}
        binaryStatus={binaryStatus}
        onSave={onSave}
        onRecheckBinaries={onRecheckBinaries}
        className={
          asWindow ? "min-h-0 flex-1" : "h-[calc(85vh-8rem)] min-h-[25rem]"
        }
      />
    </div>
  );
}

export function SettingsDialog({
  open,
  onOpenChange,
  settings,
  binaryStatus,
  onSave,
  onRecheckBinaries,
}: SettingsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90vh] overflow-hidden p-0 sm:max-w-5xl"
        showCloseButton={false}
      >
        {open && (
          <SettingsPanel
            settings={settings}
            binaryStatus={binaryStatus}
            onSave={onSave}
            onRecheckBinaries={onRecheckBinaries}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface SettingsFormProps {
  settings: AppSettings;
  binaryStatus: BinaryStatus | null;
  onSave: (next: Partial<AppSettings>) => Promise<void>;
  onRecheckBinaries: () => Promise<void>;
  className?: string;
}

export function SettingsForm({
  settings,
  binaryStatus,
  onSave,
  onRecheckBinaries,
  className = "h-[calc(85vh-8rem)] min-h-[25rem]",
}: SettingsFormProps) {
  const [section, setSection] = useState<
    | "general"
    | "downloads"
    | "tools"
    | "appearance"
    | "behavior"
    | "devices"
    | "debug"
  >("general");
  const [outputDir, setOutputDir] = useState(settings.outputDir);
  const [domainFolders, setDomainFolders] = useState(
    Object.entries(settings.domainDownloadDirs).map(([domain, folder]) => ({
      domain,
      folder,
    })),
  );
  const [ytDlpPath, setYtDlpPath] = useState(settings.ytDlpPath);
  const [ffmpegPath, setFfmpegPath] = useState(settings.ffmpegPath);
  const [ytDlpCheckInterval, setYtDlpCheckInterval] =
    useState<YtDlpCheckInterval>(settings.ytDlpCheckInterval);
  const [cookiesFromBrowser, setCookiesFromBrowser] = useState<CookiesBrowser>(
    settings.cookiesFromBrowser,
  );
  const [theme, setTheme] = useState<ThemeMode>(settings.theme);
  const [saveDownloadHistory, setSaveDownloadHistory] = useState(
    settings.saveDownloadHistory,
  );
  const [autoAnalyzeUrl, setAutoAnalyzeUrl] = useState(settings.autoAnalyzeUrl);
  const [closeToTaskbar, setCloseToTaskbar] = useState(settings.closeToTaskbar);
  const [startMinimizedToTray, setStartMinimizedToTray] = useState(
    settings.startMinimizedToTray,
  );
  const [launchAtStartup, setLaunchAtStartup] = useState(
    settings.launchAtStartup,
  );
  const [checking, setChecking] = useState(false);
  const onSaveRef = useRef(onSave);
  const isInitialMountRef = useRef(true);
  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }
    const timeout = window.setTimeout(() => {
      void onSaveRef.current({
        outputDir,
        domainDownloadDirs: Object.fromEntries(
          domainFolders
            .map(
              ({ domain, folder }) =>
                [
                  domain
                    .trim()
                    .toLowerCase()
                    .replace(/^https?:\/\//, "")
                    .replace(/^www\./, "")
                    .replace(/\/$/, ""),
                  folder.trim(),
                ] as const,
            )
            .filter(([domain, folder]) => domain && folder),
        ),
        ytDlpPath,
        ffmpegPath,
        ytDlpCheckInterval,
        cookiesFromBrowser,
        theme,
        saveDownloadHistory,
        autoAnalyzeUrl,
        closeToTaskbar,
        startMinimizedToTray,
        launchAtStartup,
      });
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [
    outputDir,
    domainFolders,
    ytDlpPath,
    ffmpegPath,
    ytDlpCheckInterval,
    cookiesFromBrowser,
    theme,
    saveDownloadHistory,
    autoAnalyzeUrl,
    closeToTaskbar,
    startMinimizedToTray,
    launchAtStartup,
  ]);

  const handleBrowse = async () => {
    const dir = await window.api.selectDirectory();
    if (dir) setOutputDir(dir);
  };

  const handleBrowseDomainFolder = async (index: number) => {
    const folder = await window.api.selectDirectory();
    if (folder) {
      setDomainFolders((current) =>
        current.map((entry, i) => (i === index ? { ...entry, folder } : entry)),
      );
    }
  };

  const handleRecheck = async () => {
    setChecking(true);
    try {
      await onSave({ ytDlpPath, ffmpegPath });
      await onRecheckBinaries();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className={`flex flex-col md:flex-row ${className}`}>
      <nav
        aria-label="Settings sections"
        className="flex shrink-0 gap-1 overflow-x-auto border-b p-2 md:w-48 md:flex-col md:overflow-visible md:border-b-0 md:border-r"
      >
        {(
          [
            ["general", "General", Settings2],
            ["downloads", "Downloads", Download],
            ["tools", "Tools", SlidersHorizontal],
            ["appearance", "Appearance", Palette],
            ["behavior", "Window", Settings2],
            ["devices", "Devices", Smartphone],
            ["debug", "Debug", Bug],
          ] as const
        ).map(([id, label, Icon]) => (
          <Button
            key={id}
            type="button"
            variant={section === id ? "secondary" : "ghost"}
            className="justify-start"
            onClick={() => setSection(id)}
          >
            <Icon className="mr-2 size-4" />
            {label}
          </Button>
        ))}
      </nav>
      <ScrollArea className="min-h-0 min-w-0 flex-1">
        <div className="space-y-4 p-4 md:p-6">
          {section === "devices" && (
            <div className="space-y-4">
              <PhonePairingCard />
              <ConnectedDevicesCard />
            </div>
          )}
          {section === "downloads" && (
            <>
              <div className="space-y-2">
                <Label htmlFor="output-dir">Default Download Folder</Label>
                <div className="flex gap-2">
                  <Input
                    id="output-dir"
                    value={outputDir}
                    onChange={(e) => setOutputDir(e.target.value)}
                    placeholder="C:\Users\...\Downloads"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={handleBrowse}
                  >
                    <FolderOpen className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Domain Download Folders</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setDomainFolders((current) => [
                        ...current,
                        { domain: "", folder: "" },
                      ])
                    }
                  >
                    <Plus className="mr-1 h-4 w-4" /> Add Domain
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Choose a folder for any domain. Downloads from domains without
                  a rule use the default download folder.
                </p>
                {domainFolders.map((entry, index) => (
                  <div key={index} className="space-y-2 rounded-lg border p-3">
                    <div className="flex gap-2">
                      <Input
                        aria-label="Domain"
                        value={entry.domain}
                        onChange={(event) =>
                          setDomainFolders((current) =>
                            current.map((item, i) =>
                              i === index
                                ? { ...item, domain: event.target.value }
                                : item,
                            ),
                          )
                        }
                        placeholder="youtube.com"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remove domain folder"
                        onClick={() =>
                          setDomainFolders((current) =>
                            current.filter((_, i) => i !== index),
                          )
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="flex gap-2">
                      <Input
                        aria-label="Download folder"
                        value={entry.folder}
                        readOnly
                        placeholder="Choose a folder"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Choose folder"
                        onClick={() => void handleBrowseDomainFolder(index)}
                      >
                        <FolderOpen className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {section === "tools" && (
            <>
              <div className="space-y-2">
                <Label htmlFor="ytdlp-path">yt-dlp Executable</Label>
                <Input
                  id="ytdlp-path"
                  value={ytDlpPath}
                  onChange={(e) => setYtDlpPath(e.target.value)}
                  placeholder="yt-dlp"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ytdlp-check-interval">
                  yt-dlp Check Interval
                </Label>
                <Select
                  value={ytDlpCheckInterval}
                  onValueChange={(value) =>
                    setYtDlpCheckInterval(value as YtDlpCheckInterval)
                  }
                >
                  <SelectTrigger id="ytdlp-check-interval">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Every day</SelectItem>
                    <SelectItem value="weekly">Every 7 days</SelectItem>
                    <SelectItem value="monthly">Every month</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ffmpeg-path">FFmpeg Executable</Label>
                <Input
                  id="ffmpeg-path"
                  value={ffmpegPath}
                  onChange={(e) => setFfmpegPath(e.target.value)}
                  placeholder="ffmpeg"
                />
              </div>

              <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-foreground">
                    Dependency Status
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={handleRecheck}
                    disabled={checking}
                  >
                    <RefreshCw
                      className={`h-3 w-3 mr-1 ${checking ? "animate-spin" : ""}`}
                    />
                    Re-check
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  {binaryStatus?.ytDlpAvailable ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
                  )}
                  <span className="text-muted-foreground">
                    yt-dlp:{" "}
                    <span className="text-foreground font-mono">
                      {binaryStatus?.ytDlpAvailable
                        ? binaryStatus.ytDlpVersion
                        : "Not found"}
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {binaryStatus?.ffmpegAvailable ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  )}
                  <span className="text-muted-foreground">
                    FFmpeg:{" "}
                    <span className="text-foreground font-mono">
                      {binaryStatus?.ffmpegAvailable
                        ? binaryStatus.ffmpegVersion
                        : "Not found (needed for merging/audio)"}
                    </span>
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="cookies-browser">Browser Cookies</Label>
                <Combobox
                  id="cookies-browser"
                  options={BROWSER_COOKIE_OPTIONS}
                  value={cookiesFromBrowser}
                  onValueChange={(v) =>
                    setCookiesFromBrowser(v as CookiesBrowser)
                  }
                  placeholder="Select a browser..."
                  searchPlaceholder="Search browser..."
                  emptyText="No matching browser."
                />
                <p className="text-[11px] text-muted-foreground">
                  Passes{" "}
                  <code className="font-mono">--cookies-from-browser</code> to
                  yt-dlp for age-restricted or login-protected videos.
                </p>
              </div>
            </>
          )}

          {section === "appearance" && (
            <>
              <div className="space-y-2">
                <Label>Theme</Label>
                <Select
                  items={THEME_ITEMS}
                  value={theme}
                  onValueChange={(v) => {
                    if (v) setTheme(v as ThemeMode);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(THEME_ITEMS).map(([val, label]) => (
                      <SelectItem key={val} value={val}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Fonts</Label>
                <TypographySettings />
              </div>
            </>
          )}

          {section === "general" && (
            <>
              <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/20 px-3.5 py-3">
                <div className="space-y-0.5">
                  <Label htmlFor="auto-analyze-url" className="cursor-pointer">
                    Auto-Analyze URLs
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Automatically fetch video metadata when a valid URL is
                    entered or pasted.
                  </p>
                </div>
                <Switch
                  id="auto-analyze-url"
                  checked={autoAnalyzeUrl}
                  onCheckedChange={setAutoAnalyzeUrl}
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/20 px-3.5 py-3">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="save-download-history"
                    className="cursor-pointer"
                  >
                    Save Download History
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Keep finished downloads in the list across app restarts.
                  </p>
                </div>
                <Switch
                  id="save-download-history"
                  checked={saveDownloadHistory}
                  onCheckedChange={setSaveDownloadHistory}
                />
              </div>
            </>
          )}

          {section === "behavior" && (
            <>
              <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/20 px-3.5 py-3">
                <div className="space-y-0.5">
                  <Label htmlFor="launch-at-startup" className="cursor-pointer">
                    Launch at Windows startup
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Start YTD Studio when you sign in to Windows.
                  </p>
                </div>
                <Switch
                  id="launch-at-startup"
                  checked={launchAtStartup}
                  onCheckedChange={setLaunchAtStartup}
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/20 px-3.5 py-3">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="start-minimized-to-tray"
                    className="cursor-pointer"
                  >
                    Start minimized to tray
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Start the app in the system tray without showing the main
                    window.
                  </p>
                </div>
                <Switch
                  id="start-minimized-to-tray"
                  checked={startMinimizedToTray}
                  onCheckedChange={setStartMinimizedToTray}
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/20 px-3.5 py-3">
                <div className="space-y-0.5">
                  <Label htmlFor="close-to-taskbar" className="cursor-pointer">
                    Close the app to the taskbar
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Keep the app running in the system tray when closing the
                    main window.
                  </p>
                </div>
                <Switch
                  id="close-to-taskbar"
                  checked={closeToTaskbar}
                  onCheckedChange={setCloseToTaskbar}
                />
              </div>
            </>
          )}

          {section === "debug" && <DebugSettings />}
        </div>
      </ScrollArea>
    </div>
  );
}
