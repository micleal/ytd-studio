import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { AppSettings, BinaryStatus } from "@ytd/shared";
import { Button } from "@ytd/ui/components/button";
import { ScrollArea } from "@ytd/ui/components/scroll-area";
import { SettingsForm } from "../components/settings/SettingsDialog";
import { SettingsResetButton } from "../components/settings/SettingsResetButton";

type Platform = Awaited<ReturnType<Window["api"]["getWindowState"]>>["platform"];

function applyTheme(themeMode: AppSettings["theme"]) {
  const root = document.documentElement;
  if (themeMode === "dark") {
    root.classList.add("dark");
  } else if (themeMode === "light") {
    root.classList.remove("dark");
  } else {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    root.classList.toggle("dark", prefersDark);
  }
}

export function SettingsWindow() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [binaryStatus, setBinaryStatus] = useState<BinaryStatus | null>(null);
  const [platform, setPlatform] = useState<Platform>("win32");
  const [resetVersion, setResetVersion] = useState(0);

  useEffect(() => {
    document.title = "Settings";

    let active = true;
    const init = async () => {
      const [loadedSettings, status, windowState] = await Promise.all([
        window.api.getSettings(),
        window.api.checkBinaries(),
        window.api.getWindowState(),
      ]);

      if (!active) return;
      setSettings(loadedSettings);
      setBinaryStatus(status);
      setPlatform(windowState.platform);
      applyTheme(loadedSettings.theme);
    };

    void init();

    const unsubscribeSettings = window.api.onSettingsChanged((updated) => {
      setSettings(updated);
      applyTheme(updated.theme);
    });

    return () => {
      active = false;
      unsubscribeSettings();
    };
  }, []);

  const theme = settings?.theme;

  useEffect(() => {
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => applyTheme("system");
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, [theme]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        void window.api.closeWindow();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleSave = async (partial: Partial<AppSettings>) => {
    const prevSaveHistory = settings?.saveDownloadHistory ?? false;
    const updated = await window.api.updateSettings(partial);
    setSettings(updated);
    applyTheme(updated.theme);

    if (prevSaveHistory && !updated.saveDownloadHistory) {
      await window.api.clearHistory();
    }
  };

  const handleRecheckBinaries = async () => {
    const status = await window.api.checkBinaries();
    setBinaryStatus(status);
  };

  const isMac = platform === "darwin";

  return (
    <div className="flex h-screen select-none flex-col overflow-hidden bg-background text-foreground">
      <div className="app-drag relative flex h-9 shrink-0 items-center justify-between border-b bg-background/95">
        <div className="pointer-events-none absolute inset-x-0 flex justify-center">
          <span className="truncate text-xs font-medium text-muted-foreground">Settings</span>
        </div>

        <SettingsResetButton
          variant="ghost"
          onReset={(updated) => {
            setSettings(updated);
            applyTheme(updated.theme);
            setResetVersion((version) => version + 1);
          }}
          className="app-no-drag ml-2 h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
        />

        <div className="ml-auto flex h-full items-center">
          {!isMac && (
            <Button
              type="button"
              onClick={() => void window.api.closeWindow()}
              aria-label="Close"
              title="Close"
              className="app-no-drag inline-flex h-full w-11 items-center justify-center rounded-none bg-transparent text-muted-foreground shadow-none transition-colors hover:bg-destructive hover:text-destructive-foreground"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <div className="px-5 py-4">
          <div className="mb-3 space-y-1">
            <h1 className="text-base font-semibold tracking-tight">Settings</h1>
            <p className="text-xs text-muted-foreground">
              Configure your default download folder, binary paths, and appearance.
            </p>
          </div>

          {settings && (
            <SettingsForm
              key={resetVersion}
              settings={settings}
              binaryStatus={binaryStatus}
              onSave={handleSave}
              onRecheckBinaries={handleRecheckBinaries}
            />
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
