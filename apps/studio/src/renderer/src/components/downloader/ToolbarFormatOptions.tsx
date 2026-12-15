import {
  Ad,
  Code2,
  Image,
  ListMusic,
  Subtitles,
} from "lucide-react";
import type {
  AudioFormat,
  AudioQuality,
  DownloadMode,
  VideoFormat,
  VideoQuality,
} from "@ytd/shared";
import { ToggleGroup, ToggleGroupItem } from "@ytd/ui/components/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@ytd/ui/components/tooltip";

export interface ToolbarFormatOptionsProps {
  mode: DownloadMode;
  onModeChange: (mode: DownloadMode) => void;
  videoQuality: VideoQuality;
  onVideoQualityChange: (quality: VideoQuality) => void;
  videoFormat: VideoFormat;
  onVideoFormatChange: (format: VideoFormat) => void;
  audioFormat: AudioFormat;
  onAudioFormatChange: (format: AudioFormat) => void;
  audioQuality: AudioQuality;
  onAudioQualityChange: (quality: AudioQuality) => void;
  embedThumbnail: boolean;
  onEmbedThumbnailChange: (enabled: boolean) => void;
  embedMetadata: boolean;
  onEmbedMetadataChange: (enabled: boolean) => void;
  embedSubtitles: boolean;
  onEmbedSubtitlesChange: (enabled: boolean) => void;
  sponsorBlock: boolean;
  onSponsorBlockChange: (enabled: boolean) => void;
  downloadPlaylist: boolean;
  onDownloadPlaylistChange: (enabled: boolean) => void;
}

export function ToolbarFormatOptions({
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
}: ToolbarFormatOptionsProps) {
  return (
    <ToggleGroup
      multiple
      variant="outline"
      size="sm"
      value={[
        ...(embedThumbnail ? ["thumbnail"] : []),
        ...(embedMetadata ? ["metadata"] : []),
        ...(mode === "video" && embedSubtitles ? ["subtitles"] : []),
        ...(sponsorBlock ? ["sponsorblock"] : []),
        ...(downloadPlaylist ? ["playlist"] : []),
      ]}
      onValueChange={(values) => {
        const selected = new Set(values);
        onEmbedThumbnailChange(selected.has("thumbnail"));
        onEmbedMetadataChange(selected.has("metadata"));
        onEmbedSubtitlesChange(selected.has("subtitles"));
        onSponsorBlockChange(selected.has("sponsorblock"));
        onDownloadPlaylistChange(selected.has("playlist"));
      }}
      aria-label="Download options"
      className="flex-wrap"
    >
      <Tooltip>
        <TooltipTrigger>
          <ToggleGroupItem
            value="thumbnail"
            aria-label="Embed thumbnail"
            className="h-8 px-2.5 text-xs"
          >
            <Image />
          </ToggleGroupItem>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="font-semibold">
          Toggle to download video thumbnail
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger>
          <ToggleGroupItem
            value="metadata"
            aria-label="Embed metadata"
            className="h-8 px-2.5 text-xs"
          >
            <Code2 />
          </ToggleGroupItem>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="font-semibold">
          Toggle to download video metadata
        </TooltipContent>
      </Tooltip>
      {mode === "video" && (
        <Tooltip>
          <TooltipTrigger>
            <ToggleGroupItem
              value="subtitles"
              aria-label="Embed subtitles"
              className="h-8 px-2.5 text-xs"
            >
              <Subtitles />
            </ToggleGroupItem>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="font-semibold">
            Toggle to download video subtitles
          </TooltipContent>
        </Tooltip>
      )}
      <Tooltip>
        <TooltipTrigger>
          <ToggleGroupItem
            value="sponsorblock"
            aria-label="SponsorBlock"
            className="h-8 px-2.5 text-xs"
          >
            <Ad />
          </ToggleGroupItem>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="font-semibold">
          Toggle to remove sponsors, intros, outros and self-promos
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger>
          <ToggleGroupItem
            value="playlist"
            aria-label="Download playlist"
            className="h-8 px-2.5 text-xs"
          >
            <ListMusic />
          </ToggleGroupItem>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="font-semibold">
          Toggle to download the whole playlist
        </TooltipContent>
      </Tooltip>
    </ToggleGroup>
  );
}
