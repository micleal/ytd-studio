import { useEffect, useState } from "react";

import type { AppSettings, BinaryStatus } from "@ytd/shared";
import { useTheme } from "@ytd/ui/components/providers/theme-provider";

import { SettingsPanel } from "../components/settings/SettingsDialog";

export function SettingsWindow() {
  const { setTheme } = useTheme();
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
    };

    void init();

    const unsubscribeSettings = window.api.onSettingsChanged((updated) => {
      setSettings(updated);
    });

    return () => {
      active = false;
      unsubscribeSettings();
    };
  }, []);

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
    setTheme(updated.theme);

    if (prevSaveHistory && !updated.saveDownloadHistory) {
      await window.api.clearHistory();
    }
  };

  const handleRecheckBinaries = async () => {
    const status = await window.api.checkBinaries();
    setBinaryStatus(status);
  };

  if (!settings) {
    return <div className="bg-background h-screen" />;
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
        setTheme(updated.theme);
      }}
      onClose={() => void window.api.closeWindow()}
    />
  );
}
