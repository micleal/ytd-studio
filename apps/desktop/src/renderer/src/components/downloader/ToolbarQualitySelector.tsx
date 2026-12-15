import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ytd/ui";
import { ToolbarFormatOptionsProps } from "./ToolbarFormatOptions";
import {
  AudioFormat,
  AudioQuality,
  VideoFormat,
  VideoQuality,
} from "@ytd/shared";

const VIDEO_QUALITY_ITEMS: ReadonlyArray<{
  value: VideoQuality;
  label: string;
}> = [
  { value: "best", label: "Best Available" },
  { value: "2160", label: "4K (2160p)" },
  { value: "1440", label: "1440p (QHD)" },
  { value: "1080", label: "1080p (Full HD)" },
  { value: "720", label: "720p (HD)" },
  { value: "480", label: "480p (SD)" },
  { value: "360", label: "360p" },
];

const VIDEO_FORMAT_ITEMS: ReadonlyArray<{ value: VideoFormat; label: string }> =
  [
    { value: "mp4", label: "MP4 (Most Compatible)" },
    { value: "mkv", label: "MKV (Best Quality)" },
    { value: "webm", label: "WebM" },
  ];

const AUDIO_FORMAT_ITEMS: ReadonlyArray<{ value: AudioFormat; label: string }> =
  [
    { value: "mp3", label: "MP3" },
    { value: "m4a", label: "M4A (AAC)" },
    { value: "opus", label: "Opus" },
    { value: "flac", label: "FLAC (Lossless)" },
    { value: "wav", label: "WAV" },
  ];

const AUDIO_QUALITY_ITEMS: ReadonlyArray<{
  value: AudioQuality;
  label: string;
}> = [
  { value: "0", label: "Best Available" },
  { value: "320K", label: "320 kbps" },
  { value: "192K", label: "192 kbps" },
  { value: "128K", label: "128 kbps" },
];

export function ToolbarQualitySelector({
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
  if (mode === "video") {
    return (
      <>
        <div>
          <Select
            items={VIDEO_QUALITY_ITEMS}
            value={videoQuality}
            onValueChange={(value) => {
              if (value) onVideoQualityChange(value as VideoQuality);
            }}
          >
            <SelectTrigger className="h-8 w-36 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VIDEO_QUALITY_ITEMS.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Select
            items={VIDEO_FORMAT_ITEMS}
            value={videoFormat}
            onValueChange={(value) => {
              if (value) onVideoFormatChange(value as VideoFormat);
            }}
          >
            <SelectTrigger className="h-8 max-w-50 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VIDEO_FORMAT_ITEMS.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </>
    );
  }

  return (
    <>
      <div>
        <Select
          items={AUDIO_FORMAT_ITEMS}
          value={audioFormat}
          onValueChange={(value) => {
            if (value) onAudioFormatChange(value as AudioFormat);
          }}
        >
          <SelectTrigger className="h-8 w-32 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AUDIO_FORMAT_ITEMS.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Select
          items={AUDIO_QUALITY_ITEMS}
          value={audioQuality}
          onValueChange={(value) => {
            if (value) onAudioQualityChange(value as AudioQuality);
          }}
        >
          <SelectTrigger className="h-8 w-36 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AUDIO_QUALITY_ITEMS.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
