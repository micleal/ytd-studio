import { AlertTriangle, Download, Film, Library, Settings } from "lucide-react";

import type { BinaryStatus } from "@ytd/shared";
import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";

import { UpdateButton } from "./UpdateButton";

interface MainHeaderProps {
  binaryStatus: BinaryStatus | null;
  activeDownloadCount: number;
  onOpenLibrary: () => void;
  onOpenMedia: () => void;
  onOpenSettings: () => void;
}

export function MainHeader({
  binaryStatus,
  activeDownloadCount,
  onOpenLibrary,
  onOpenMedia,
  onOpenSettings,
}: MainHeaderProps) {
  return (
    <header className="bg-background/85 z-20 shrink-0 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${import.meta.env.DEV ? "bg-sky-400" : "bg-primary"} text-primary-foreground shadow-xs`}
          >
            <Download className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm leading-none font-semibold tracking-tight">
              YTD Studio
            </h1>
            <p className="text-muted-foreground mt-0.5 text-[11px]">
              Simple downloads with terminal-style logs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {binaryStatus && (
            <div className="mr-1 hidden items-center gap-1.5 sm:flex">
              {binaryStatus.ytDlpAvailable ?? (
                <Badge variant={"destructive"}>
                  <AlertTriangle className="mr-1 h-3 w-3" />
                  yt-dlp
                </Badge>
              )}
              {binaryStatus.ffmpegAvailable ?? (
                <Badge variant={"warning"}>
                  <AlertTriangle className="mr-1 h-3 w-3" />
                  FFmpeg
                </Badge>
              )}
            </div>
          )}

          <UpdateButton activeDownloadCount={activeDownloadCount} />

          <Button variant="outline" size="sm" onClick={onOpenLibrary}>
            <Library className="mr-1.5 h-4 w-4" />
            Library
          </Button>

          <Button variant="outline" size="sm" onClick={onOpenMedia}>
            <Film className="mr-1.5 h-4 w-4" />
            Open File
          </Button>

          <Button variant="outline" size="sm" onClick={onOpenSettings}>
            <Settings className="mr-1.5 h-4 w-4" />
            Settings
          </Button>
        </div>
      </div>
    </header>
  );
}
