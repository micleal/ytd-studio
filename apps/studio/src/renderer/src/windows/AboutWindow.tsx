import { useEffect, useState } from "react";

import { Copy, Download, RefreshCw, RotateCcw, X } from "lucide-react";

import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";

import { RestartConfirmDialog } from "@/components/UpdateDialog";
import {
  fetchActiveDownloadCount,
  formatUpdateChannel,
  useUpdateState,
} from "@/hooks/useUpdateState";

type AboutInfo = Awaited<ReturnType<Window["api"]["getAboutInfo"]>>;
type Platform = Awaited<
  ReturnType<Window["api"]["getWindowState"]>
>["platform"];

export function AboutWindow() {
  const [info, setInfo] = useState<AboutInfo | null>(null);
  const [platform, setPlatform] = useState<Platform>("win32");
  const { update, checkForUpdates, downloadUpdate, installUpdate } =
    useUpdateState();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [activeDownloads, setActiveDownloads] = useState(0);

  const handleInstallClick = async () => {
    const count = await fetchActiveDownloadCount();
    if (count > 0) {
      setActiveDownloads(count);
      setConfirmOpen(true);
      return;
    }
    await installUpdate();
  };

  const handleCheckOrRetry = () => {
    if (update?.status === "error" && update.availableVersion !== null) {
      void downloadUpdate();
    } else {
      void checkForUpdates();
    }
  };

  const isChecking = update?.status === "checking";
  const isDownloading = update?.status === "downloading";
  const isDownloaded = update?.status === "downloaded";
  const isError = update?.status === "error";

  const updateStatusText = (() => {
    if (!update) return "—";
    if (update.status === "checking") return "Checking...";
    if (update.status === "available")
      return `v${update.availableVersion} available`;
    if (update.status === "downloading")
      return `Downloading ${update.downloadProgress ?? 0}%`;
    if (update.status === "downloaded")
      return `v${update.availableVersion} ready`;
    if (update.status === "error") return "Update failed";
    if (update.status === "not-available") return "Up to date";
    return "Ready";
  })();

  useEffect(() => {
    document.title = "About YTD Studio";

    const init = async () => {
      const [aboutInfo, windowState] = await Promise.all([
        window.api.getAboutInfo(),
        window.api.getWindowState(),
      ]);

      setInfo(aboutInfo);
      setPlatform(windowState.platform);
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

  const handleCopy = () => {};

  return (
    <div className="bg-background text-foreground flex h-screen flex-col overflow-hidden select-none">
      {/* Titlebar */}
      <div className="app-drag bg-background/95 relative flex h-9 shrink-0 items-center justify-between border-b">
        <div className="pointer-events-none absolute inset-x-0 flex justify-center">
          <span className="text-muted-foreground truncate text-xs font-medium">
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
              className="app-no-drag text-muted-foreground hover:bg-destructive hover:text-destructive-foreground inline-flex h-full w-11 items-center justify-center transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col items-center justify-between gap-1 px-6 py-5 text-center">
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

        <div className="bg-card/50 w-full divide-y rounded-lg border text-center text-xs">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex flex-col items-center gap-0.5 px-3.5 py-2.5"
            >
              <span className="text-muted-foreground">{row.label}</span>
              <span className="text-foreground font-mono font-medium select-text">
                {row.value}
              </span>
            </div>
          ))}
          <div className="flex flex-col items-center gap-1.5 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">Updates</span>
              {update && (
                <Badge variant="outline" className="text-[10px]">
                  {formatUpdateChannel(update.channel)}
                </Badge>
              )}
            </div>
            <span
              className={`font-medium ${isError ? "text-destructive" : "text-foreground"}`}
              title={isError && update?.error ? update.error : undefined}
            >
              {updateStatusText}
            </span>
            {isDownloaded ? (
              <Button
                type="button"
                size="sm"
                className="h-7 text-xs"
                onClick={() => void handleInstallClick()}
              >
                <RotateCcw className="mr-1.5 h-3 w-3" />
                Restart &amp; Install
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={!update || isChecking || isDownloading}
                onClick={handleCheckOrRetry}
              >
                <RefreshCw
                  className={`mr-1.5 h-3 w-3 ${isChecking || isDownloading ? "animate-spin" : ""}`}
                />
                {isError
                  ? "Retry"
                  : isDownloading
                    ? "Downloading..."
                    : isChecking
                      ? "Checking..."
                      : "Check for updates"}
              </Button>
            )}
          </div>
        </div>

        <RestartConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          version={update?.availableVersion ?? null}
          activeDownloadCount={activeDownloads}
          onConfirm={() => {
            setConfirmOpen(false);
            void installUpdate();
          }}
        />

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
