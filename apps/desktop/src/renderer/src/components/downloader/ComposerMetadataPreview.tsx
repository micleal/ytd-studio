import { formatDuration, formatViews } from "@/lib/utils";
import type { VideoMetadata } from "@ytd/shared";
import { Badge, Button, ButtonGroupSeparator } from "@ytd/ui";
import { Download, ListVideoIcon } from "lucide-react";
import { ButtonGroup } from "@ytd/ui";
import type { SubtitleTrack } from '@ytd/shared'
import { MetadataSubtitleLanguageCombobox } from './MetadadaSubtitleLanguage'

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
    <div className="flex flex-col sm:flex-row gap-4 rounded-xl border bg-muted/30 p-3.5">
      {metadata.thumbnail && (
        <img
          src={metadata.thumbnail}
          alt={metadata.title}
          className="h-28 w-full sm:w-48 rounded-lg object-cover shrink-0 bg-muted"
        />
      )}
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-semibold text-sm justify-between leading-snug line-clamp-2">
            {metadata.title}
          </h2>
          <Badge variant="outline" className="shrink-0">
            {metadata.extractor}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">{metadata.uploader}</p>
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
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
              <ListVideoIcon className="h-3 w-3 mr-1" />
              Playlist{" "}
              {metadata.playlistCount
                ? `(${metadata.playlistCount} items)`
                : ""}
            </Badge>
          )}
        </div>
        <div className="space-y-1.5 pt-2">
          <span className="block text-xs text-muted-foreground">Subtitle languages</span>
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
