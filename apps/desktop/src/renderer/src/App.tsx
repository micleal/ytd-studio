import { useEffect, useState } from 'react'
import {
  ClipboardPaste,
  Download,
  Film,
  FolderOpen,
  Loader2,
  Music,
  Search,
  Settings,
  AlertTriangle,
  CheckCircle2,
  ListVideo,
  Sparkles
} from 'lucide-react'
import type {
  AppSettings,
  AudioFormat,
  AudioQuality,
  BinaryStatus,
  DownloadItem,
  DownloadMode,
  DownloadOptions,
  VideoFormat,
  VideoMetadata,
  VideoQuality
} from '@yt-dlp-app/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { SettingsDialog } from '@/components/SettingsDialog'
import { DownloadCard } from '@/components/DownloadCard'
import { formatDuration, formatViews } from '@/lib/utils'

export default function App() {
  const [settings, setSettings] = useState<AppSettings>({
    outputDir: '',
    ytDlpPath: 'yt-dlp',
    ffmpegPath: 'ffmpeg',
    cookiesFromBrowser: 'none',
    theme: 'dark'
  })
  const [binaryStatus, setBinaryStatus] = useState<BinaryStatus | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  // Composer state
  const [url, setUrl] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [analyzeError, setAnalyzeError] = useState<string | null>(null)
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null)

  const [mode, setMode] = useState<DownloadMode>('video')
  const [videoQuality, setVideoQuality] = useState<VideoQuality>('1080')
  const [videoFormat, setVideoFormat] = useState<VideoFormat>('mp4')
  const [audioFormat, setAudioFormat] = useState<AudioFormat>('mp3')
  const [audioQuality, setAudioQuality] = useState<AudioQuality>('0')
  const [embedSubtitles, setEmbedSubtitles] = useState(false)
  const [embedThumbnail, setEmbedThumbnail] = useState(true)
  const [embedMetadata, setEmbedMetadata] = useState(true)
  const [sponsorBlock, setSponsorBlock] = useState(false)
  const [downloadPlaylist, setDownloadPlaylist] = useState(false)

  // Downloads list
  const [downloads, setDownloads] = useState<DownloadItem[]>([])

  // Apply theme
  useEffect(() => {
    const root = document.documentElement
    const applyTheme = (themeMode: AppSettings['theme']) => {
      if (themeMode === 'dark') {
        root.classList.add('dark')
      } else if (themeMode === 'light') {
        root.classList.remove('dark')
      } else {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
        root.classList.toggle('dark', prefersDark)
      }
    }
    applyTheme(settings.theme)
  }, [settings.theme])

  // Initial load & IPC progress listener
  useEffect(() => {
    const init = async () => {
      const [loadedSettings, binaries] = await Promise.all([
        window.api.getSettings(),
        window.api.checkBinaries()
      ])
      setSettings(loadedSettings)
      setBinaryStatus(binaries)
    }
    init()

    const unsubscribe = window.api.onDownloadProgress((event) => {
      setDownloads((prev) =>
        prev.map((item) => {
          if (item.id !== event.id) return item
          return {
            ...item,
            status: event.status ?? item.status,
            progress: event.progress ?? item.progress,
            speed: event.speed !== undefined ? event.speed : item.speed,
            eta: event.eta !== undefined ? event.eta : item.eta,
            totalSize: event.totalSize !== undefined ? event.totalSize : item.totalSize,
            filePath: event.filePath !== undefined ? event.filePath : item.filePath,
            error: event.error !== undefined ? event.error : item.error,
            logs: event.logLine ? [...item.logs.slice(-150), event.logLine] : item.logs
          }
        })
      )
    })

    return unsubscribe
  }, [])

  const handleSaveSettings = async (partial: Partial<AppSettings>) => {
    const updated = await window.api.updateSettings(partial)
    setSettings(updated)
  }

  const handleRecheckBinaries = async () => {
    const status = await window.api.checkBinaries()
    setBinaryStatus(status)
  }

  const handlePaste = async () => {
    const text = await window.api.readClipboard()
    if (text) {
      setUrl(text)
      setAnalyzeError(null)
    }
  }

  const handleAnalyze = async (targetUrl?: string) => {
    const cleanUrl = (targetUrl ?? url).trim()
    if (!cleanUrl) return

    setAnalyzing(true)
    setAnalyzeError(null)
    setMetadata(null)

    try {
      const info = await window.api.fetchMetadata(cleanUrl)
      setMetadata(info)
      setDownloadPlaylist(info.isPlaylist)
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Failed to fetch video info')
    } finally {
      setAnalyzing(false)
    }
  }

  const handleBrowseOutputDir = async () => {
    const dir = await window.api.selectDirectory()
    if (dir) {
      await handleSaveSettings({ outputDir: dir })
    }
  }

  const handleStartDownload = async () => {
    const cleanUrl = url.trim()
    if (!cleanUrl || !settings.outputDir) return

    const id = crypto.randomUUID()
    const options: DownloadOptions = {
      mode,
      videoQuality,
      videoFormat,
      audioFormat,
      audioQuality,
      outputDir: settings.outputDir,
      embedSubtitles,
      embedThumbnail,
      embedMetadata,
      sponsorBlock,
      downloadPlaylist
    }

    const newItem: DownloadItem = {
      id,
      url: cleanUrl,
      title: metadata?.title || cleanUrl,
      thumbnail: metadata?.thumbnail || null,
      uploader: metadata?.uploader || 'Direct URL',
      status: 'queued',
      progress: 0,
      speed: '',
      eta: '',
      totalSize: '',
      outputDir: settings.outputDir,
      filePath: null,
      options,
      error: null,
      logs: [],
      createdAt: Date.now()
    }

    setDownloads((prev) => [newItem, ...prev])
    await window.api.startDownload({ id, url: cleanUrl, options })
  }

  const handleCancel = async (id: string) => {
    await window.api.cancelDownload(id)
    setDownloads((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: 'cancelled',
              speed: '',
              eta: '',
              logs: [...item.logs, 'Cancelled by user.']
            }
          : item
      )
    )
  }

  const handleRetry = async (item: DownloadItem) => {
    setDownloads((prev) =>
      prev.map((d) =>
        d.id === item.id
          ? { ...d, status: 'queued', progress: 0, speed: '', eta: '', error: null, logs: [] }
          : d
      )
    )
    await window.api.startDownload({ id: item.id, url: item.url, options: item.options })
  }

  const handleRemove = (id: string) => {
    setDownloads((prev) => prev.filter((item) => item.id !== id))
  }

  const handleClearCompleted = () => {
    setDownloads((prev) =>
      prev.filter(
        (item) =>
          item.status === 'downloading' ||
          item.status === 'post-processing' ||
          item.status === 'queued'
      )
    )
  }

  const hasFinished = downloads.some(
    (d) => d.status === 'completed' || d.status === 'error' || d.status === 'cancelled'
  )

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <Download className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight leading-none">YTD Studio</h1>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Media downloader without the terminal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {binaryStatus && (
              <div className="hidden sm:flex items-center gap-1.5 mr-1">
                <Badge variant={binaryStatus.ytDlpAvailable ? 'success' : 'destructive'}>
                  {binaryStatus.ytDlpAvailable ? (
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                  ) : (
                    <AlertTriangle className="h-3 w-3 mr-1" />
                  )}
                  yt-dlp
                </Badge>
                <Badge variant={binaryStatus.ffmpegAvailable ? 'success' : 'warning'}>
                  {binaryStatus.ffmpegAvailable ? (
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                  ) : (
                    <AlertTriangle className="h-3 w-3 mr-1" />
                  )}
                  FFmpeg
                </Badge>
              </div>
            )}

            <Button variant="outline" size="sm" onClick={() => setSettingsOpen(true)}>
              <Settings className="h-4 w-4 mr-1.5" />
              Settings
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-6 py-6">
        {/* Missing yt-dlp alert */}
        {binaryStatus && !binaryStatus.ytDlpAvailable && (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
              <div>
                <p className="font-medium text-destructive">yt-dlp was not found on your system</p>
                <p className="text-xs text-muted-foreground">
                  Install yt-dlp (e.g.{' '}
                  <code className="font-mono">winget install yt-dlp.yt-dlp</code>) or set its path
                  in Settings.
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setSettingsOpen(true)}>
              Configure
            </Button>
          </div>
        )}

        {/* Composer Card */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">New Download</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* URL Bar */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value)
                    if (metadata && e.target.value.trim() !== metadata.webpageUrl) {
                      setMetadata(null)
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAnalyze()
                  }}
                  placeholder="Paste a YouTube, Twitch, Vimeo, or any yt-dlp supported URL..."
                  className="h-10 pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-0.5 h-9 w-9 text-muted-foreground"
                  onClick={handlePaste}
                  title="Paste from clipboard"
                >
                  <ClipboardPaste className="h-4 w-4" />
                </Button>
              </div>

              <Button
                type="button"
                variant="secondary"
                className="h-10 px-4"
                onClick={() => handleAnalyze()}
                disabled={!url.trim() || analyzing || !binaryStatus?.ytDlpAvailable}
              >
                {analyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                ) : (
                  <Search className="h-4 w-4 mr-1.5" />
                )}
                Analyze
              </Button>
            </div>

            {analyzeError && (
              <p className="text-xs text-destructive bg-destructive/10 rounded-md px-3 py-2 font-mono">
                {analyzeError}
              </p>
            )}

            {/* Metadata Preview */}
            {metadata && (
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
                    <h2 className="font-semibold text-sm leading-snug line-clamp-2">
                      {metadata.title}
                    </h2>
                    <Badge variant="outline" className="shrink-0">
                      {metadata.extractor}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{metadata.uploader}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
                    {metadata.duration !== null && (
                      <Badge variant="secondary">{formatDuration(metadata.duration)}</Badge>
                    )}
                    {metadata.viewCount !== null && <span>{formatViews(metadata.viewCount)}</span>}
                    {metadata.isPlaylist && (
                      <Badge variant="warning">
                        <ListVideo className="h-3 w-3 mr-1" />
                        Playlist {metadata.playlistCount ? `(${metadata.playlistCount} items)` : ''}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Format & Quality Controls */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Mode</Label>
                <Tabs value={mode} onValueChange={(v) => setMode(v as DownloadMode)}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="video">
                      <Film className="h-3.5 w-3.5 mr-1.5" />
                      Video
                    </TabsTrigger>
                    <TabsTrigger value="audio">
                      <Music className="h-3.5 w-3.5 mr-1.5" />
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
                      value={videoQuality}
                      onValueChange={(v) => setVideoQuality(v as VideoQuality)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="best">Best Available</SelectItem>
                        <SelectItem value="2160">4K (2160p)</SelectItem>
                        <SelectItem value="1440">1440p (QHD)</SelectItem>
                        <SelectItem value="1080">1080p (Full HD)</SelectItem>
                        <SelectItem value="720">720p (HD)</SelectItem>
                        <SelectItem value="480">480p (SD)</SelectItem>
                        <SelectItem value="360">360p</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Container Format</Label>
                    <Select
                      value={videoFormat}
                      onValueChange={(v) => setVideoFormat(v as VideoFormat)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mp4">MP4 (Most Compatible)</SelectItem>
                        <SelectItem value="mkv">MKV (Best Quality)</SelectItem>
                        <SelectItem value="webm">WebM</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label>Audio Format</Label>
                    <Select
                      value={audioFormat}
                      onValueChange={(v) => setAudioFormat(v as AudioFormat)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mp3">MP3</SelectItem>
                        <SelectItem value="m4a">M4A (AAC)</SelectItem>
                        <SelectItem value="opus">Opus</SelectItem>
                        <SelectItem value="flac">FLAC (Lossless)</SelectItem>
                        <SelectItem value="wav">WAV</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Audio Quality</Label>
                    <Select
                      value={audioQuality}
                      onValueChange={(v) => setAudioQuality(v as AudioQuality)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">Best Available</SelectItem>
                        <SelectItem value="320K">320 kbps</SelectItem>
                        <SelectItem value="192K">192 kbps</SelectItem>
                        <SelectItem value="128K">128 kbps</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
            </div>

            {/* Extra Options */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border bg-muted/20 px-4 py-3">
              <div className="flex items-center gap-2">
                <Switch
                  id="embed-thumb"
                  checked={embedThumbnail}
                  onCheckedChange={setEmbedThumbnail}
                />
                <Label htmlFor="embed-thumb" className="text-xs font-normal cursor-pointer">
                  Embed Thumbnail
                </Label>
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  id="embed-meta"
                  checked={embedMetadata}
                  onCheckedChange={setEmbedMetadata}
                />
                <Label htmlFor="embed-meta" className="text-xs font-normal cursor-pointer">
                  Embed Metadata
                </Label>
              </div>

              {mode === 'video' && (
                <div className="flex items-center gap-2">
                  <Switch
                    id="embed-subs"
                    checked={embedSubtitles}
                    onCheckedChange={setEmbedSubtitles}
                  />
                  <Label htmlFor="embed-subs" className="text-xs font-normal cursor-pointer">
                    Embed Subtitles
                  </Label>
                </div>
              )}

              <div className="flex items-center gap-2">
                <Switch
                  id="sponsorblock"
                  checked={sponsorBlock}
                  onCheckedChange={setSponsorBlock}
                />
                <Label htmlFor="sponsorblock" className="text-xs font-normal cursor-pointer">
                  SponsorBlock
                </Label>
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  id="playlist-toggle"
                  checked={downloadPlaylist}
                  onCheckedChange={setDownloadPlaylist}
                />
                <Label htmlFor="playlist-toggle" className="text-xs font-normal cursor-pointer">
                  Download Playlist
                </Label>
              </div>
            </div>

            {/* Destination & Primary Action */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleBrowseOutputDir}
                  className="shrink-0"
                >
                  <FolderOpen className="h-4 w-4 mr-1.5" />
                  Save To
                </Button>
                <span
                  className="truncate text-xs text-muted-foreground font-mono"
                  title={settings.outputDir}
                >
                  {settings.outputDir || 'Loading...'}
                </span>
              </div>

              <Button
                type="button"
                size="lg"
                onClick={handleStartDownload}
                disabled={!url.trim() || !binaryStatus?.ytDlpAvailable}
                className="shrink-0"
              >
                <Download className="h-4 w-4 mr-1.5" />
                Download Now
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Downloads Queue */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Downloads</h2>
              <Badge variant="secondary">{downloads.length}</Badge>
            </div>
            {hasFinished && (
              <Button variant="ghost" size="sm" onClick={handleClearCompleted}>
                Clear Finished
              </Button>
            )}
          </div>

          {downloads.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
              <Sparkles className="h-8 w-8 text-muted-foreground/50 mb-3" />
              <p className="text-sm font-medium">No downloads yet</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                Paste any video or audio URL above, pick your preferred quality, and hit Download
                Now.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {downloads.map((item) => (
                <DownloadCard
                  key={item.id}
                  item={item}
                  onCancel={handleCancel}
                  onRetry={handleRetry}
                  onRemove={handleRemove}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        binaryStatus={binaryStatus}
        onSave={handleSaveSettings}
        onRecheckBinaries={handleRecheckBinaries}
      />
    </div>
  )
}
