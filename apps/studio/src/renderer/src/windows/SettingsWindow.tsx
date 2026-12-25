import { useEffect, useState } from "react";
import type { AppSettings, BinaryStatus } from "@ytd/shared";
import { SettingsPanel } from "../components/settings/SettingsDialog";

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

  useEffect(() => {
    document.title = "Settings";

    let active = true;
    const init = async () => {
      const [loadedSettings, status] = await Promise.all([
        window.api.getSettings(),
        window.api.checkBinaries(),
      ]);

      if (!active) return;
      setSettings(loadedSettings);
      setBinaryStatus(status);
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

  if (!settings) {
    return <div className="h-screen bg-background" />;
  }

  return (
    <SettingsPanel
      asWindow
      settings={settings}
      binaryStatus={binaryStatus}
      onSave={handleSave}
      onRecheckBinaries={handleRecheckBinaries}
      onReset={(updated) => {
        setSettings(updated);
        applyTheme(updated.theme);
      }}
      onClose={() => void window.api.closeWindow()}
    />
  );
}
