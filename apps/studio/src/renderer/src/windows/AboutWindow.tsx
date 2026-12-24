import { useEffect, useState } from "react";
import { Copy, Download, X } from "lucide-react";
import type { AppSettings } from "@ytd/shared";
import { Button } from "@ytd/ui/components/button";

type AboutInfo = Awaited<ReturnType<Window["api"]["getAboutInfo"]>>;
type Platform = Awaited<
  ReturnType<Window["api"]["getWindowState"]>
>["platform"];

export function AboutWindow() {
  const [info, setInfo] = useState<AboutInfo | null>(null);
  const [platform, setPlatform] = useState<Platform>("win32");

  useEffect(() => {
    document.title = "About YTD Studio";

    const init = async () => {
      const [aboutInfo, settings, windowState] = await Promise.all([
        window.api.getAboutInfo(),
        window.api.getSettings(),
        window.api.getWindowState(),
      ]);

      setInfo(aboutInfo);
      setPlatform(windowState.platform);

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
    };

    void init();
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

  const isMac = platform === "darwin";

  const rows = [
    { label: "App Version", value: info ? `v${info.appVersion}` : "—" },
    {
      label: "Electron Version",
      value: info ? `v${info.electronVersion}` : "—",
    },
    {
      label: "Chromium Version",
      value: info ? `v${info.chromiumVersion}` : "—",
    },
    { label: "V8 Version", value: info ? `v${info.v8Version}` : "—" },
  ];

  const handleCopy = () => {
    
  }

  return (
    <div className="flex h-screen select-none flex-col overflow-hidden bg-background text-foreground">
      {/* Titlebar */}
      <div className="app-drag relative flex h-9 shrink-0 items-center justify-between border-b bg-background/95">
        <div className="pointer-events-none absolute inset-x-0 flex justify-center">
          <span className="truncate text-xs font-medium text-muted-foreground">
            About {info?.name ?? "YTD Studio"}
          </span>
        </div>

        <div className="ml-auto flex h-full items-center">
          {!isMac && (
            <button
              type="button"
              onClick={() => void window.api.closeWindow()}
              aria-label="Close"
              title="Close"
              className="app-no-drag inline-flex h-full w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-destructive hover:text-destructive-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-1 items-center justify-between px-6 py-5 text-center">
        <div className="flex flex-col items-center text-center">
          <div
            className={`mb-3 flex h-12 w-12 items-center justify-center rounded-xl ${import.meta.env.DEV ? "bg-sky-400" : "bg-primary"} text-primary-foreground shadow-sm`}
          >
            <Download className="h-6 w-6" />
          </div>
          <h1 className="text-base font-semibold tracking-tight">
            {info?.name ?? "YTD Studio"}
          </h1>
          {/* <p className="mt-0.5 text-xs text-muted-foreground">
            Media downloader without the terminal
          </p> */}
        </div>

        <div className="w-full divide-y rounded-lg border bg-card/50 text-center text-xs">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex flex-col items-center gap-0.5 px-3.5 py-2.5"
            >
              <span className="text-muted-foreground">{row.label}</span>
              <span className="select-text font-mono font-medium text-foreground">
                {row.value}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={handleCopy}
          >
            <Copy />
            Copy
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => void window.api.closeWindow()}
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
