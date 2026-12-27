import {
  Copy,
  Download,
  ExternalLink,
  FilePlus,
  Film,
  FolderOpen,
  Minus,
  Music,
  Square,
  X,
} from "lucide-react";

import type { PlayerMediaState } from "@ytd/shared";

import { Button } from "../button";

interface PlayerTitleBarProps {
  media: PlayerMediaState | null;
  defaultTitle: string;
  isMac: boolean;
  isWindowFullScreen: boolean;
  isMaximized: boolean;
  onOpenMedia: () => void;
  onOpenStudio: () => void;
  onShowInFolder: (filePath: string) => void;
  onOpenExternal: (filePath: string) => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onClose: () => void;
}

export function PlayerTitleBar({
  media,
  defaultTitle,
  isMac,
  isWindowFullScreen,
  isMaximized,
  onOpenMedia,
  onOpenStudio,
  onShowInFolder,
  onOpenExternal,
  onMinimize,
  onToggleMaximize,
  onClose,
}: PlayerTitleBarProps) {
  const isAudio = media?.mode === "audio";
  const title = media?.title ?? defaultTitle;

  return (
    <div className="app-drag bg-background/95 relative z-30 flex h-9 shrink-0 items-center justify-between border-b">
      <div
        className={`flex min-w-0 items-center gap-2 ${
          isMac && !isWindowFullScreen ? "pl-19" : "pl-3"
        }`}
      >
        <div className="bg-primary/15 text-primary flex h-5 w-5 shrink-0 items-center justify-center rounded">
          {isAudio ? (
            <Music className="h-3 w-3" />
          ) : (
            <Film className="h-3 w-3" />
          )}
        </div>
        <span
          className="text-foreground truncate text-xs font-medium"
          title={title}
        >
          {title}
        </span>
        {media?.uploader && (
          <span className="text-muted-foreground hidden truncate text-xs sm:inline">
            • {media.uploader}
          </span>
        )}
      </div>

      <div className="app-no-drag ml-2 flex h-full shrink-0 items-center">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground h-6 px-2 text-[11px]"
          onClick={onOpenStudio}
          title="Open the Studio window"
        >
          <span className="bg-primary flex size-4 items-center justify-center rounded">
            <Download className="size-3" />
          </span>
          Studio
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground h-6 px-2 text-[11px]"
          onClick={onOpenMedia}
          title="Open a video or audio file"
        >
          <FilePlus className="mr-1 h-3 w-3" />
          Open
        </Button>
        {media && (
          <div className="mr-1 flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground h-6 px-2 text-[11px]"
              onClick={() => onShowInFolder(media.filePath)}
              title="Show in folder"
            >
              <FolderOpen className="mr-1 h-3 w-3" />
              Folder
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground h-6 px-2 text-[11px]"
              onClick={() => onOpenExternal(media.filePath)}
              title="Open in external player"
            >
              <ExternalLink className="mr-1 h-3 w-3" />
              External
            </Button>
          </div>
        )}

        {!isMac && (
          <>
            <button
              type="button"
              onClick={onMinimize}
              aria-label="Minimize"
              title="Minimize"
              className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-full w-11 items-center justify-center transition-colors"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleMaximize}
              aria-label={isMaximized ? "Restore" : "Maximize"}
              title={isMaximized ? "Restore" : "Maximize"}
              className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-full w-11 items-center justify-center transition-colors"
            >
              {isMaximized ? (
                <Copy className="h-3 w-3 -scale-x-100" />
              ) : (
                <Square className="h-3 w-3" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="text-muted-foreground hover:bg-destructive hover:text-destructive-foreground inline-flex h-full w-11 items-center justify-center transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
