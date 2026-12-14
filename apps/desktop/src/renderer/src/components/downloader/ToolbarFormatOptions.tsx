import { Film, Music } from 'lucide-react'
import type {
  AudioFormat,
  AudioQuality,
  DownloadMode,
  VideoFormat,
  VideoQuality
} from '@ytd/shared'
import { Tabs, TabsList, TabsTrigger } from '@ytd/ui/components/tabs'
import { ToggleGroup, ToggleGroupItem } from '@ytd/ui/components/toggle-group'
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

export interface ToolbarFormatOptionsProps {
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
  onDownloadPlaylistChange
}: ToolbarFormatOptionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/20 p-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="shrink-0">
          <Tabs value={mode} onValueChange={(value) => onModeChange(value as DownloadMode)}>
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
        {mode === 'video' ? (
          <>
            <div className="space-y-2">
              <Select
                items={VIDEO_QUALITY_ITEMS}
                value={videoQuality}
                onValueChange={(value) => {
                  if (value) onVideoQualityChange(value as VideoQuality)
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
            <div className="space-y-2">
              <Select
                items={VIDEO_FORMAT_ITEMS}
                value={videoFormat}
                onValueChange={(value) => {
                  if (value) onVideoFormatChange(value as VideoFormat)
                }}
              >
                <SelectTrigger className="h-8 w-40 text-xs">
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
              <Select
                items={AUDIO_FORMAT_ITEMS}
                value={audioFormat}
                onValueChange={(value) => {
                  if (value) onAudioFormatChange(value as AudioFormat)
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
            <div className="space-y-2">
              <Select
                items={AUDIO_QUALITY_ITEMS}
                value={audioQuality}
                onValueChange={(value) => {
                  if (value) onAudioQualityChange(value as AudioQuality)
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
        )}
      </div>
      <ToggleGroup
        multiple
        variant="outline"
        size="sm"
        spacing={0}
        value={[
          ...(embedThumbnail ? ['thumbnail'] : []),
          ...(embedMetadata ? ['metadata'] : []),
          ...(mode === 'video' && embedSubtitles ? ['subtitles'] : []),
          ...(sponsorBlock ? ['sponsorblock'] : []),
          ...(downloadPlaylist ? ['playlist'] : [])
        ]}
        onValueChange={(values) => {
          const selected = new Set(values)
          onEmbedThumbnailChange(selected.has('thumbnail'))
          onEmbedMetadataChange(selected.has('metadata'))
          onEmbedSubtitlesChange(selected.has('subtitles'))
          onSponsorBlockChange(selected.has('sponsorblock'))
          onDownloadPlaylistChange(selected.has('playlist'))
        }}
        aria-label="Download options"
        className="flex-wrap"
      >
        <ToggleGroupItem value="thumbnail" aria-label="Embed thumbnail" className="h-8 px-2.5 text-xs">Thumbnail</ToggleGroupItem>
        <ToggleGroupItem value="metadata" aria-label="Embed metadata" className="h-8 px-2.5 text-xs">Metadata</ToggleGroupItem>
        {mode === 'video' && <ToggleGroupItem value="subtitles" aria-label="Embed subtitles" className="h-8 px-2.5 text-xs">Subtitles</ToggleGroupItem>}
        <ToggleGroupItem value="sponsorblock" aria-label="SponsorBlock" className="h-8 px-2.5 text-xs">SponsorBlock</ToggleGroupItem>
        <ToggleGroupItem value="playlist" aria-label="Download playlist" className="h-8 px-2.5 text-xs">Playlist</ToggleGroupItem>
      </ToggleGroup>
    </div>
  )
}
