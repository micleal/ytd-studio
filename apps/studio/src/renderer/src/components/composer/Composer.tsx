import { useEffect, useRef, useState } from "react";

import type { VideoMetadata } from "@ytd/shared";
import { cn } from "@ytd/ui";

import type { ToolbarFormatOptionsProps } from "./ToolbarFormatOptions";

import { ComposerEditor } from "./ComposerEditor";
import { ComposerHistoryContainer } from "./ComposerHistoryContainer";
import { ComposerToolbar } from "./ComposerToolbar";

export interface ComposerProps {
  url: string;
  onUrlChange: (url: string) => void;
  onAnalyze: () => void;
  onPaste: () => void;
  analyzing: boolean;
  canAnalyze: boolean;
  metadataHistory: VideoMetadata[];
  onSelectHistoryItem: (metadata: VideoMetadata) => void;
  onDeleteHistoryItem: (webpageUrl: string) => void;
}

export function Composer({
  url,
  onUrlChange,
  onAnalyze,
  onPaste,
  analyzing,
  canAnalyze,
  metadataHistory,
  onSelectHistoryItem,
  onDeleteHistoryItem,
  mode,
  onModeChange,
  videoQuality,
  onVideoQualityChange,
  videoFormat,
  onVideoFormatChange,
  audioFormat,
  onAudioFormatChange,
  audioQuality,
  onAudioQualityChange,
  embedThumbnail,
  onEmbedThumbnailChange,
  embedMetadata,
  onEmbedMetadataChange,
  embedSubtitles,
  onEmbedSubtitlesChange,
  sponsorBlock,
  onSponsorBlockChange,
  downloadPlaylist,
  onDownloadPlaylistChange,
}: ComposerProps & ToolbarFormatOptionsProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!historyOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setHistoryOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHistoryOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [historyOpen]);

  return (
    <div ref={containerRef} className="relative">
      <div
        className={cn(
          "bg-sidebar ring-primary flex flex-col gap-1 rounded-xl border px-2 pt-3 pb-1.5 focus-within:ring-2",
        )}
      >
        <ComposerEditor
          url={url}
          onUrlChange={onUrlChange}
          onAnalyze={onAnalyze}
          onPaste={onPaste}
          analyzing={analyzing}
          canAnalyze={canAnalyze}
          metadataHistory={metadataHistory}
          onSelectHistoryItem={onSelectHistoryItem}
          onDeleteHistoryItem={onDeleteHistoryItem}
          historyOpen={historyOpen}
          setHistoryOpen={setHistoryOpen}
        />
        <ComposerToolbar
          mode={mode}
          onModeChange={onModeChange}
          videoQuality={videoQuality}
          onVideoQualityChange={onVideoQualityChange}
          videoFormat={videoFormat}
          onVideoFormatChange={onVideoFormatChange}
          audioFormat={audioFormat}
          onAudioFormatChange={onAudioFormatChange}
          audioQuality={audioQuality}
          onAudioQualityChange={onAudioQualityChange}
          embedThumbnail={embedThumbnail}
          onEmbedThumbnailChange={onEmbedThumbnailChange}
          embedMetadata={embedMetadata}
          onEmbedMetadataChange={onEmbedMetadataChange}
          embedSubtitles={embedSubtitles}
          onEmbedSubtitlesChange={onEmbedSubtitlesChange}
          sponsorBlock={sponsorBlock}
          onSponsorBlockChange={onSponsorBlockChange}
          downloadPlaylist={downloadPlaylist}
          onDownloadPlaylistChange={onDownloadPlaylistChange}
        />
      </div>
      {historyOpen && (
        <ComposerHistoryContainer
          metadataHistory={metadataHistory}
          onSelectHistoryItem={onSelectHistoryItem}
          onDeleteHistoryItem={onDeleteHistoryItem}
          setHistoryOpen={setHistoryOpen}
        />
      )}
    </div>
  );
}
