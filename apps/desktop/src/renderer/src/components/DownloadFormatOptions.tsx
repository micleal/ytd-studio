import { Film, Music } from 'lucide-react'
import type {
  AudioFormat,
  AudioQuality,
  DownloadMode,
  VideoFormat,
  VideoQuality
} from '@ytd/shared'
import { Label } from '@ytd/ui/components/label'
import { Switch } from '@ytd/ui/components/switch'
import { Tabs, TabsList, TabsTrigger } from '@ytd/ui/components/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@ytd/ui/components/select'

const VIDEO_QUALITY_ITEMS: ReadonlyArray<{ value: VideoQuality; label: string }> = [
  { value: 'best', label: 'Best Available' },
  { value: '2160', label: '4K (2160p)' },
  { value: '1440', label: '1440p (QHD)' },
  { value: '1080', label: '1080p (Full HD)' },
  { value: '720', label: '720p (HD)' },
  { value: '480', label: '480p (SD)' },
  { value: '360', label: '360p' }
]

const VIDEO_FORMAT_ITEMS: ReadonlyArray<{ value: VideoFormat; label: string }> = [
  { value: 'mp4', label: 'MP4 (Most Compatible)' },
  { value: 'mkv', label: 'MKV (Best Quality)' },
  { value: 'webm', label: 'WebM' }
]

const AUDIO_FORMAT_ITEMS: ReadonlyArray<{ value: AudioFormat; label: string }> = [
  { value: 'mp3', label: 'MP3' },
  { value: 'm4a', label: 'M4A (AAC)' },
  { value: 'opus', label: 'Opus' },
  { value: 'flac', label: 'FLAC (Lossless)' },
  { value: 'wav', label: 'WAV' }
]

const AUDIO_QUALITY_ITEMS: ReadonlyArray<{ value: AudioQuality; label: string }> = [
  { value: '0', label: 'Best Available' },
  { value: '320K', label: '320 kbps' },
  { value: '192K', label: '192 kbps' },
  { value: '128K', label: '128 kbps' }
]

interface DownloadFormatOptionsProps {
  mode: DownloadMode
  onModeChange: (mode: DownloadMode) => void
  videoQuality: VideoQuality
  onVideoQualityChange: (quality: VideoQuality) => void
  videoFormat: VideoFormat
  onVideoFormatChange: (format: VideoFormat) => void
  audioFormat: AudioFormat
  onAudioFormatChange: (format: AudioFormat) => void
  audioQuality: AudioQuality
  onAudioQualityChange: (quality: AudioQuality) => void
  embedThumbnail: boolean
  onEmbedThumbnailChange: (enabled: boolean) => void
  embedMetadata: boolean
  onEmbedMetadataChange: (enabled: boolean) => void
  embedSubtitles: boolean
  onEmbedSubtitlesChange: (enabled: boolean) => void
  sponsorBlock: boolean
  onSponsorBlockChange: (enabled: boolean) => void
  downloadPlaylist: boolean
  onDownloadPlaylistChange: (enabled: boolean) => void
}

export function DownloadFormatOptions({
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
  onDownloadPlaylistChange
}: DownloadFormatOptionsProps) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="space-y-2">
          <Label>Mode</Label>
          <Tabs value={mode} onValueChange={(value) => onModeChange(value as DownloadMode)}>
            <TabsList className="grid w-full grid-cols-2">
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
        {mode === 'video' ? (
          <>
            <div className="space-y-2">
              <Label>Quality</Label>
              <Select
                items={VIDEO_QUALITY_ITEMS}
                value={videoQuality}
                onValueChange={(value) => {
                  if (value) onVideoQualityChange(value as VideoQuality)
                }}
              >
                <SelectTrigger>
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
            <div className="space-y-2">
              <Label>Container Format</Label>
              <Select
                items={VIDEO_FORMAT_ITEMS}
                value={videoFormat}
                onValueChange={(value) => {
                  if (value) onVideoFormatChange(value as VideoFormat)
                }}
              >
                <SelectTrigger>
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
        ) : (
          <>
            <div className="space-y-2">
              <Label>Audio Format</Label>
              <Select
                items={AUDIO_FORMAT_ITEMS}
                value={audioFormat}
                onValueChange={(value) => {
                  if (value) onAudioFormatChange(value as AudioFormat)
                }}
              >
                <SelectTrigger>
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
            <div className="space-y-2">
              <Label>Audio Quality</Label>
              <Select
                items={AUDIO_QUALITY_ITEMS}
                value={audioQuality}
                onValueChange={(value) => {
                  if (value) onAudioQualityChange(value as AudioQuality)
                }}
              >
                <SelectTrigger>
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
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border bg-muted/20 px-4 py-3">
        <OptionSwitch
          id="embed-thumb"
          label="Embed Thumbnail"
          checked={embedThumbnail}
          onChange={onEmbedThumbnailChange}
        />
        <OptionSwitch
          id="embed-meta"
          label="Embed Metadata"
          checked={embedMetadata}
          onChange={onEmbedMetadataChange}
        />
        {mode === 'video' && (
          <OptionSwitch
            id="embed-subs"
            label="Embed Subtitles"
            checked={embedSubtitles}
            onChange={onEmbedSubtitlesChange}
          />
        )}
        <OptionSwitch
          id="sponsorblock"
          label="SponsorBlock"
          checked={sponsorBlock}
          onChange={onSponsorBlockChange}
        />
        <OptionSwitch
          id="playlist-toggle"
          label="Download Playlist"
          checked={downloadPlaylist}
          onChange={onDownloadPlaylistChange}
        />
      </div>
    </>
  )
}

function OptionSwitch({
  id,
  label,
  checked,
  onChange
}: {
  id: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
      <Label htmlFor={id} className="cursor-pointer text-xs font-normal">
        {label}
      </Label>
    </div>
  )
}
