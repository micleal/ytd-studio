import { useEffect, useRef, useState } from "react";

import {
  AlertTriangle,
  Bug,
  Download,
  Palette,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Smartphone,
  X,
} from "lucide-react";

import type {
  AppSettings,
  BinaryStatus,
  CookiesBrowser,
  PlayerTitleBarStyle,
  ThemeMode,
  UpdateChannel,
  YtDlpCheckInterval,
} from "@ytd/shared";
import { cn } from "@ytd/ui";
import { McpIcon as Mcp } from "@ytd/ui";
import { Button } from "@ytd/ui/components/button";
import { Dialog, DialogClose, DialogContent } from "@ytd/ui/components/dialog";
import { ScrollArea } from "@ytd/ui/components/scroll-area";

import { AppearanceSettings } from "./AppearanceSettings";
import { DebugSettings } from "./DebugSettings";
import { DevicesSettings } from "./DevicesSettings";
import { DownloadsSettings } from "./DownloadsSettings";
import { GeneralSettings } from "./GeneralSettings";
import { MCPSettings } from "./MCPSettings";
import { SettingsResetButton } from "./SettingsResetButton";
import { ToolsSettings } from "./ToolsSettings";
import { WindowSettings } from "./WindowSettings";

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
        asWindow && "bg-background text-foreground h-screen select-none",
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
    | "mcp"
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
  const [playerTitleBarStyle, setPlayerTitleBarStyle] =
    useState<PlayerTitleBarStyle>(settings.playerTitleBarStyle ?? "overlay");
  const [saveDownloadHistory, setSaveDownloadHistory] = useState(
    settings.saveDownloadHistory ?? true,
  );
  const [autoAnalyzeUrl, setAutoAnalyzeUrl] = useState(
    settings.autoAnalyzeUrl ?? true,
  );
  const [closeToTaskbar, setCloseToTaskbar] = useState(
    settings.closeToTaskbar ?? false,
  );
  const [startMinimizedToTray, setStartMinimizedToTray] = useState(
    settings.startMinimizedToTray ?? false,
  );
  const [launchAtStartup, setLaunchAtStartup] = useState(
    settings.launchAtStartup ?? false,
  );
  const [hardwareAcceleration, setHardwareAcceleration] = useState(
    settings.hardwareAcceleration ?? true,
  );
  const [directCompositionOverlays, setDirectCompositionOverlays] = useState(
    settings.directCompositionOverlays ?? true,
  );
  const [updateChannel, setUpdateChannel] = useState<UpdateChannel>(
    settings.updateChannel ?? "release",
  );
  const [dismissedRestartAlert, setDismissedRestartAlert] = useState(false);
  const [isRestarting, setIsRestarting] = useState(false);
  const [restartError, setRestartError] = useState<string | null>(null);
  const [startupGraphics, setStartupGraphics] = useState<{
    hardwareAcceleration: boolean;
    directCompositionOverlays: boolean;
  } | null>(null);
  useEffect(() => {
    let active = true;
    void window.api.getStartupGraphicsSettings().then((snapshot) => {
      if (active) {
        setStartupGraphics(snapshot);
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const needsRestart =
    startupGraphics !== null &&
    (hardwareAcceleration !== startupGraphics.hardwareAcceleration ||
      directCompositionOverlays !== startupGraphics.directCompositionOverlays);
  const onSaveRef = useRef(onSave);
  const saveTimeoutRef = useRef<number | null>(null);
  const isInitialMountRef = useRef(true);
  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }
    saveTimeoutRef.current = window.setTimeout(() => {
      saveTimeoutRef.current = null;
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
        playerTitleBarStyle,
        saveDownloadHistory,
        autoAnalyzeUrl,
        closeToTaskbar,
        startMinimizedToTray,
        launchAtStartup,
      });
    }, 300);
    return () => {
      if (saveTimeoutRef.current !== null) {
        window.clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }
    };
  }, [
    outputDir,
    domainFolders,
    ytDlpPath,
    ffmpegPath,
    ytDlpCheckInterval,
    cookiesFromBrowser,
    theme,
    playerTitleBarStyle,
    saveDownloadHistory,
    autoAnalyzeUrl,
    closeToTaskbar,
    startMinimizedToTray,
    launchAtStartup,
  ]);

  const handleHardwareAccelerationChange = (next: boolean) => {
    setHardwareAcceleration(next);
    void onSave({ hardwareAcceleration: next });
  };

  const handleDirectCompositionOverlaysChange = (next: boolean) => {
    setDirectCompositionOverlays(next);
    void onSave({ directCompositionOverlays: next });
  };

  const handleUpdateChannelChange = (next: UpdateChannel) => {
    setUpdateChannel(next);
    void onSave({ updateChannel: next });
  };

  const handleRestartNow = async () => {
    if (saveTimeoutRef.current !== null) {
      window.clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    setIsRestarting(true);
    setRestartError(null);
    try {
      await onSaveRef.current({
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
        playerTitleBarStyle,
        saveDownloadHistory,
        autoAnalyzeUrl,
        closeToTaskbar,
        startMinimizedToTray,
        launchAtStartup,
        hardwareAcceleration,
        directCompositionOverlays,
        updateChannel,
      });
      await window.api.restartApp();
    } catch (error) {
      setRestartError(
        error instanceof Error
          ? `Could not save settings before restart: ${error.message}`
          : "Could not save settings before restart.",
      );
      setIsRestarting(false);
    }
  };

  const handleRecheck = async () => {
    await onSave({ ytDlpPath, ffmpegPath });
    await onRecheckBinaries();
  };

  return (
    <div className={`flex flex-col md:flex-row ${className}`}>
      <nav
        aria-label="Settings sections"
        className="flex shrink-0 gap-1 overflow-x-auto border-b p-2 md:w-48 md:flex-col md:overflow-visible md:border-r md:border-b-0"
      >
        {(
          [
            ["general", "General", Settings2],
            ["downloads", "Downloads", Download],
            ["tools", "Tools", SlidersHorizontal],
            ["appearance", "Appearance", Palette],
            ["behavior", "Window", Settings2],
            ["mcp", "MCP", Mcp],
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
          {needsRestart && !dismissedRestartAlert && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="size-4 shrink-0" />
                  <span>
                    Restart YTD Studio to apply your graphics setting changes.
                  </span>
                </div>
                {restartError && (
                  <p className="text-destructive pl-6.5 text-xs">
                    {restartError}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isRestarting}
                  onClick={() => setDismissedRestartAlert(true)}
                >
                  Later
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isRestarting}
                  onClick={() => void handleRestartNow()}
                >
                  <RotateCcw className="mr-1.5 size-3.5" />
                  Restart now
                </Button>
              </div>
            </div>
          )}
          {section === "devices" && <DevicesSettings />}
          {section === "downloads" && (
            <DownloadsSettings
              outputDir={outputDir}
              onOutputDirChange={setOutputDir}
              domainFolders={domainFolders}
              onDomainFoldersChange={setDomainFolders}
            />
          )}
          {section === "tools" && (
            <ToolsSettings
              ytDlpPath={ytDlpPath}
              onYtDlpPathChange={setYtDlpPath}
              ffmpegPath={ffmpegPath}
              onFfmpegPathChange={setFfmpegPath}
              ytDlpCheckInterval={ytDlpCheckInterval}
              onYtDlpCheckIntervalChange={setYtDlpCheckInterval}
              cookiesFromBrowser={cookiesFromBrowser}
              onCookiesFromBrowserChange={setCookiesFromBrowser}
              binaryStatus={binaryStatus}
              onRecheck={handleRecheck}
            />
          )}
          {section === "appearance" && (
            <AppearanceSettings
              theme={theme}
              onThemeChange={setTheme}
              playerTitleBarStyle={playerTitleBarStyle}
              onPlayerTitleBarStyleChange={setPlayerTitleBarStyle}
            />
          )}
          {section === "general" && (
            <GeneralSettings
              autoAnalyzeUrl={autoAnalyzeUrl}
              onAutoAnalyzeUrlChange={setAutoAnalyzeUrl}
              saveDownloadHistory={saveDownloadHistory}
              onSaveDownloadHistoryChange={setSaveDownloadHistory}
              updateChannel={updateChannel}
              onUpdateChannelChange={handleUpdateChannelChange}
            />
          )}
          {section === "behavior" && (
            <WindowSettings
              launchAtStartup={launchAtStartup}
              onLaunchAtStartupChange={setLaunchAtStartup}
              startMinimizedToTray={startMinimizedToTray}
              onStartMinimizedToTrayChange={setStartMinimizedToTray}
              closeToTaskbar={closeToTaskbar}
              onCloseToTaskbarChange={setCloseToTaskbar}
              hardwareAcceleration={hardwareAcceleration}
              onHardwareAccelerationChange={handleHardwareAccelerationChange}
              directCompositionOverlays={directCompositionOverlays}
              onDirectCompositionOverlaysChange={
                handleDirectCompositionOverlaysChange
              }
            />
          )}
          {section === "debug" && <DebugSettings />}
          {section === "mcp" && <MCPSettings />}
        </div>
      </ScrollArea>
    </div>
  );
}
