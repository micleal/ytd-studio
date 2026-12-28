import { useEffect, useRef, useState } from "react";

import type { VideoMetadata } from "@ytd/shared";
import { cn } from "@ytd/ui";

import type { ToolbarFormatOptionsProps } from "./ToolbarFormatOptions";

import { ComposerEditor } from "./ComposerEditor";
import { ComposerHistoryContainer } from "./ComposerHistoryContainer";
import { ComposerToolbar } from "./ComposerToolbar";

export interface DownloaderComposerProps {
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

export function DownloaderComposer({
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
}: DownloaderComposerProps & ToolbarFormatOptionsProps) {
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
          "bg-input/20 ring-primary flex flex-col gap-1 rounded-xl border px-2 pt-3 pb-1.5 focus-within:ring-2",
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
    //   <div ref={containerRef} className="relative flex gap-2">
    //     <div className="relative flex-col flex-1 items-center border p-2 border-border rounded-lg">
    //       <Button
    //         type="button"
    //         variant="ghost"
    //         size="icon-sm"
    //         className="absolute left-1 top-1 z-10 text-muted-foreground"
    //         title="Analyzed history"
    //         aria-label="Open analyzed history"
    //         aria-expanded={historyOpen}
    //         onClick={() => setHistoryOpen((open) => !open)}
    //       >
    //         <History />
    //       </Button>
    //       <Textarea
    //         value={url}
    //         rows={1}
    //         onChange={(event) => onUrlChange(event.target.value)}
    //         onKeyDown={(event) => {
    //           if (event.key === "Enter") onAnalyze();
    //         }}
    //         placeholder="Paste a YouTube, Twitch, Vimeo, or any yt-dlp supported URL..."
    //         className="h-10 max-h-10 border-none pl-11 pr-10"
    //       />
    //       <Button
    //         type="button"
    //         variant="ghost"
    //         size="icon-sm"
    //         className="absolute right-1 top-1 text-muted-foreground"
    //         onClick={onPaste}
    //         title="Paste from clipboard"
    //         aria-label="Paste URL from clipboard"
    //       >
    //         <ClipboardPaste />
    //       </Button>

    //       {historyOpen && (
    //         <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-80 overflow-y-auto rounded-lg border bg-popover p-2 text-popover-foreground shadow-lg">
    //           <div className="mb-1 flex items-center justify-between px-1.5 py-1">
    //             <span className="text-xs font-medium">Recently analyzed</span>
    //             <span className="text-[10px] text-muted-foreground">
    //               {metadataHistory.length}
    //             </span>
    //           </div>
    //           {metadataHistory.length === 0 ? (
    //             <p className="px-2 py-5 text-center text-xs text-muted-foreground">
    //               Successfully analyzed videos will appear here.
    //             </p>
    //           ) : (
    //             <ItemGroup className="gap-1">
    //               {metadataHistory.map((entry) => (
    //                 <Item
    //                   key={entry.webpageUrl}
    //                   variant="muted"
    //                   size="sm"
    //                   role="button"
    //                   tabIndex={0}
    //                   aria-label={`Use analyzed video ${entry.title}`}
    //                   onClick={() => {
    //                     onSelectHistoryItem(entry);
    //                     setHistoryOpen(false);
    //                   }}
    //                   onKeyDown={(event) => {
    //                     if (
    //                       event.target === event.currentTarget &&
    //                       (event.key === "Enter" || event.key === " ")
    //                     ) {
    //                       event.preventDefault();
    //                       onSelectHistoryItem(entry);
    //                       setHistoryOpen(false);
    //                     }
    //                   }}
    //                   className="cursor-pointer"
    //                 >
    //                   {entry.thumbnail && (
    //                     <ItemMedia variant="image" className="h-9 w-14">
    //                       <img src={entry.thumbnail} alt="" />
    //                     </ItemMedia>
    //                   )}
    //                   <ItemContent>
    //                     <ItemTitle className="w-full truncate text-xs">
    //                       {entry.title}
    //                     </ItemTitle>
    //                     <span className="truncate text-[10px] text-muted-foreground">
    //                       {entry.uploader} · {entry.webpageUrl}
    //                     </span>
    //                   </ItemContent>
    //                   <ItemActions>
    //                     <Button
    //                       type="button"
    //                       variant="ghost"
    //                       size="icon-xs"
    //                       aria-label={`Delete ${entry.title} from analyzed history`}
    //                       title="Delete from history"
    //                       onClick={(event) => {
    //                         event.stopPropagation();
    //                         onDeleteHistoryItem(entry.webpageUrl);
    //                       }}
    //                     >
    //                       <Trash2 />
    //                     </Button>
    //                   </ItemActions>
    //                 </Item>
    //               ))}
    //             </ItemGroup>
    //           )}
    //         </div>
    //       )}
    //     </div>

    //     <Button
    //       type="button"
    //       variant="secondary"
    //       className="h-10 px-4"
    //       onClick={onAnalyze}
    //       disabled={!url.trim() || analyzing || !canAnalyze}
    //     >
    //       {analyzing ? (
    //         <Skeleton className="mr-1.5 h-4 w-4 rounded-full" />
    //       ) : (
    //         <Search className="mr-1.5 h-4 w-4" />
    //       )}
    //       Analyze
    //     </Button>
    //   </div>
  );
}
