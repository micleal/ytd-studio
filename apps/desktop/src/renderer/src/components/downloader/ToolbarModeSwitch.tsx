import { Tabs, TabsList, TabsTrigger } from "@ytd/ui";
import { ToolbarFormatOptionsProps } from "./ToolbarFormatOptions";
import { Film, Music } from "lucide-react";
import { DownloadMode } from "@ytd/shared";

export function ToolbarModeSwitch({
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
    <div className="shrink-0">
      <Tabs
        value={mode}
        onValueChange={(value) => onModeChange(value as DownloadMode)}
      >
        <TabsList className="h-8">
          <TabsTrigger value="video">
            <Film className="mr-1.5 h-3.5 w-3.5" />
            Video
          </TabsTrigger>
          <TabsTrigger value="audio">
            <Music className="mr-1.5 h-3.5 w-3.5" />
            Audio
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
