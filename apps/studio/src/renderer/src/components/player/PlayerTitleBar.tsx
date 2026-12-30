import type { FocusEvent } from "react";
import { useEffect, useRef, useState } from "react";

import {
  Download,
  ExternalLink,
  FilePlus,
  Film,
  FolderOpen,
  Music,
} from "lucide-react";

import type { PlayerMediaState } from "@ytd/shared";

import { Button } from "@ytd/ui/components/button";

interface PlayerTitleBarProps {
  media: PlayerMediaState | null;
  defaultTitle: string;
  isMac: boolean;
  isWindowFullScreen: boolean;
  isMaximized: boolean;
  overlay?: boolean;
  visible?: boolean;
  reserveWindowControlsSpace?: boolean;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onSetTitleBarOverlay?: (options: {
    color?: string;
    symbolColor?: string;
  }) => void;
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
  isMaximized: _isMaximized,
  overlay = false,
  visible = true,
  reserveWindowControlsSpace,
  onMouseEnter,
  onMouseLeave,
  onSetTitleBarOverlay,
  onOpenMedia,
  onOpenStudio,
  onShowInFolder,
  onOpenExternal,
  onMinimize: _onMinimize,
  onToggleMaximize: _onToggleMaximize,
  onClose: _onClose,
}: PlayerTitleBarProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const [hasFocus, setHasFocus] = useState(false);
  const isAudio = media?.mode === "audio";
  const title = media?.title ?? defaultTitle;
  const shouldReserveControls = reserveWindowControlsSpace ?? !isMac;
  const isVisible = visible || hasFocus;

  const handleFocusCapture = () => {
    setHasFocus(true);
  };

  const handleBlurCapture = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setHasFocus(false);
    }
  };

  useEffect(() => {
    if (isMac || !onSetTitleBarOverlay) return;

    if (overlay) {
      onSetTitleBarOverlay({ color: "#00000000", symbolColor: "#fafafa" });
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const toHex = (cssColor: string): string | undefined => {
      if (!ctx) return undefined;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = cssColor;
      ctx.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = ctx.getImageData(0, 0, 1, 1).data;
      return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
    };

    let rafId = 0;
    const syncOverlay = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const el = barRef.current;
        if (!el) return;
        const symbolColor = toHex(getComputedStyle(el).color);
        if (!symbolColor) return;
        onSetTitleBarOverlay({ color: "#00000000", symbolColor });
      });
    };

    syncOverlay();
    const observer = new MutationObserver(syncOverlay);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [isMac, onSetTitleBarOverlay, overlay]);

  const buttonClassName = overlay
    ? "h-6 px-2 text-[11px] text-white/85 hover:bg-white/15 hover:text-white"
    : "text-muted-foreground hover:text-foreground h-6 px-2 text-[11px]";

  const content = (
    <>
      <div
        className={`flex min-w-0 items-center gap-2 ${
          isMac && !isWindowFullScreen ? "pl-19" : "pl-3"
        }`}
      >
        <div
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded ${
            overlay ? "bg-white/15 text-white" : "bg-primary/15 text-primary"
          }`}
        >
          {isAudio ? (
            <Music className="h-3 w-3" />
          ) : (
            <Film className="h-3 w-3" />
          )}
        </div>
        <span
          className={`truncate text-xs font-medium ${
            overlay ? "text-white" : "text-foreground"
          }`}
          title={title}
        >
          {title}
        </span>
        {media?.uploader && (
          <span
            className={`hidden truncate text-xs sm:inline ${
              overlay ? "text-white/70" : "text-muted-foreground"
            }`}
          >
            • {media.uploader}
          </span>
        )}
      </div>

      <div
        className={`app-no-drag ml-2 flex h-full shrink-0 items-center ${
          shouldReserveControls ? "pr-35" : "pr-2"
        }`}
      >
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={buttonClassName}
          onClick={onOpenStudio}
          title="Open the Studio window"
        >
          <span
            className={`bg-primary flex size-4 items-center justify-center rounded ${
              overlay ? "text-primary-foreground" : ""
            }`}
          >
            <Download className="size-3" />
          </span>
          Studio
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={buttonClassName}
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
              className={buttonClassName}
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
              className={buttonClassName}
              onClick={() => onOpenExternal(media.filePath)}
              title="Open in external player"
            >
              <ExternalLink className="mr-1 h-3 w-3" />
              External
            </Button>
          </div>
        )}
      </div>
    </>
  );

  if (overlay) {
    return (
      <div
        ref={barRef}
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
        className={`pointer-events-none absolute inset-x-0 top-0 z-30 bg-linear-to-b from-black/80 via-black/40 to-transparent pb-6 transition-opacity duration-200 ${
          isVisible ? "opacity-100" : "opacity-0"
        }`}
      >
        <div
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          className={`flex h-9 items-center justify-between ${
            isVisible ? "app-drag pointer-events-auto" : "pointer-events-none"
          }`}
        >
          {content}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={barRef}
      className="app-drag bg-background/95 text-foreground relative z-30 flex h-9 shrink-0 items-center justify-between border-b"
    >
      {content}
    </div>
  );
}
