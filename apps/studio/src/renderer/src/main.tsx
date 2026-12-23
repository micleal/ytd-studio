import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { AboutWindow } from "./windows/AboutWindow";
import { PlayerWindow } from "./windows/PlayerWindow";
import { SettingsWindow } from "./windows/SettingsWindow";
import { MetadataWindow } from "./windows/MetadataWindow";
import { TrayPopover } from "./components/TrayPopover";
import { useTypographySettings } from "./hooks/useTypographySettings";
import "@ytd/ui/globals.css";

if (import.meta.env.DEV) {
  await import("@ytd/ui/globals.dev.css");
}

const windowParam = new URLSearchParams(window.location.search).get("window");

function RootView() {
  useTypographySettings();
  if (windowParam === "about") return <AboutWindow />;
  if (windowParam === "player") return <PlayerWindow />;
  if (windowParam === "settings") return <SettingsWindow />;
  if (windowParam === "metadata") return <MetadataWindow />;
  if (windowParam === "tray") return <TrayPopover />;
  return <App />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RootView />
  </React.StrictMode>,
);
