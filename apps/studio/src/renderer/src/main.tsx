import React, { useEffect } from "react";

import ReactDOM from "react-dom/client";

import {
  ThemeProvider,
  useTheme,
} from "@ytd/ui/components/providers/theme-provider";

import App from "./App";
import { TrayPopover } from "./components/TrayPopover";
import { useTypographySettings } from "./hooks/useTypographySettings";
import { AboutWindow } from "./windows/AboutWindow";
import { MetadataWindow } from "./windows/MetadataWindow";
import { PlayerWindow } from "./windows/PlayerWindow";
import "@ytd/ui/globals.css";

import { SettingsWindow } from "./windows/SettingsWindow";

if (import.meta.env.DEV) {
  await import("@ytd/ui/globals.dev.css");
}

const windowParam = new URLSearchParams(window.location.search).get("window");

function RootView() {
  useTypographySettings();
  const { setTheme } = useTheme();

  useEffect(() => {
    let active = true;
    void window.api.getSettings().then((settings) => {
      if (active) setTheme(settings.theme);
    });
    const unsubscribe = window.api.onSettingsChanged((updated) => {
      setTheme(updated.theme);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [setTheme]);

  if (windowParam === "about") return <AboutWindow />;
  if (windowParam === "player") return <PlayerWindow />;
  if (windowParam === "settings") return <SettingsWindow />;
  if (windowParam === "metadata") return <MetadataWindow />;
  if (windowParam === "tray") return <TrayPopover />;
  return <App />;
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element not found");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <ThemeProvider>
      <RootView />
    </ThemeProvider>
  </React.StrictMode>,
);
