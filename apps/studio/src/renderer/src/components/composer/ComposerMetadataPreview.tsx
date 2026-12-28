import { Download, ListVideoIcon } from "lucide-react";

import type { VideoMetadata } from "@ytd/shared";
import { Badge, Button, ButtonGroupSeparator } from "@ytd/ui";
import { ButtonGroup } from "@ytd/ui";

import { formatDuration, formatViews } from "@/lib/utils";

import { MetadataSubtitleLanguageCombobox } from "./MetadadaSubtitleLanguage";

export function ComposerMetadataPreview({
  metadata,
  onSave,
  onDownload,
  alreadySaved = false,
  selectedSubtitleTracks,
  onSelectedSubtitleTracksChange,
}: React.ComponentProps<"div"> & {
  metadata: VideoMetadata;
  onSave: () => void;
  onDownload: () => void;
  alreadySaved?: boolean;
  selectedSubtitleTracks: string[];
  onSelectedSubtitleTracksChange: (tracks: string[]) => void;
}) {
  return (
    <div className="bg-muted/30 flex flex-col gap-4 rounded-xl border p-3.5 sm:flex-row">
      {metadata.thumbnail && (
        <img
          src={metadata.thumbnail}
          alt={metadata.title}
          className="bg-muted h-28 w-full shrink-0 rounded-lg object-cover sm:w-48"
        />
      )}
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="line-clamp-2 justify-between text-sm leading-snug font-semibold">
            {metadata.title}
          </h2>
          <Badge variant="outline" className="shrink-0">
            {metadata.extractor}
          </Badge>
        </div>
        <p className="text-muted-foreground text-xs">{metadata.uploader}</p>
        <div className="text-muted-foreground flex flex-wrap items-center gap-2 pt-1 text-xs">
          {metadata.duration !== null && (
            <Badge variant="secondary">
              {formatDuration(metadata.duration)}
            </Badge>
          )}
          {metadata.viewCount !== null && (
            <span>{formatViews(metadata.viewCount)}</span>
          )}
          {metadata.isPlaylist && (
            <Badge variant="warning">
              <ListVideoIcon className="mr-1 h-3 w-3" />
              Playlist{" "}
              {metadata.playlistCount
                ? `(${metadata.playlistCount} items)`
                : ""}
            </Badge>
          )}
        </div>
        <div className="space-y-1.5 pt-2">
          <span className="text-muted-foreground block text-xs">
            Subtitle languages
          </span>
          <MetadataSubtitleLanguageCombobox
            tracks={metadata.subtitleTracks}
            selectedTracks={selectedSubtitleTracks}
            onSelectedTracksChange={onSelectedSubtitleTracksChange}
          />
        </div>
        <ButtonGroup>
          <Button onClick={onSave} disabled={alreadySaved}>
            {alreadySaved ? "In Download Queue" : "Add to Queue"}
          </Button>
          <ButtonGroupSeparator />
          <Button size="icon" onClick={onDownload} aria-label="Download now">
            <Download />
          </Button>
        </ButtonGroup>
      </div>
    </div>
  );
}
