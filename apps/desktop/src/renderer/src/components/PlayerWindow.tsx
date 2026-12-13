import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Captions,
  Check,
  Copy,
  ExternalLink,
  FilePlus,
  Film,
  FolderOpen,
  Gauge,
  Loader2,
  Maximize,
  Minimize,
  Minus,
  Music,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Square,
  Volume1,
  Volume2,
  VolumeX,
  X
} from 'lucide-react'
import type { AppSettings, PlayerMediaState, PlayerSubtitleTrack } from '@ytd/shared'
import { Button } from '@ytd/ui/components/button'
import { Skeleton } from '@ytd/ui/components/skeleton'

type Platform = Awaited<ReturnType<Window['api']['getWindowState']>>['platform']
type ControlMenu = 'subtitles' | 'speed' | null

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const

function applyThemeMode(themeMode: AppSettings['theme']): void {
  const root = document.documentElement
  if (themeMode === 'dark') {
    root.classList.add('dark')
  } else if (themeMode === 'light') {
    root.classList.remove('dark')
  } else {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    root.classList.toggle('dark', prefersDark)
  }
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const totalSeconds = Math.floor(seconds)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const secs = totalSeconds % 60
  const paddedSecs = String(secs).padStart(2, '0')

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${paddedSecs}`
  }
  return `${minutes}:${paddedSecs}`
}

function extractNodeText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? ''
  }
  if (node.nodeName === 'BR') {
    return '\n'
  }
  let result = ''
  node.childNodes.forEach((child) => {
    result += extractNodeText(child)
  })
  return result
}

function cueToDisplayText(cue: TextTrackCue): string {
  const vttCue = cue as VTTCue
  if (typeof vttCue.getCueAsHTML === 'function') {
    try {
      const fragment = vttCue.getCueAsHTML()
      const text = extractNodeText(fragment).trim()
      if (text) return text
    } catch {
      // Fallback to raw text stripping below
    }
  }
  const raw = typeof vttCue.text === 'string' ? vttCue.text : ''
  return raw
    .replace(/<\d{2}:\d{2}:\d{2}\.\d{3}>/g, '')
    .replace(/<\/?[^>]+>/g, '')
    .trim()
}

export function PlayerWindow() {
  const [media, setMedia] = useState<PlayerMediaState | null>(null)
  const [platform, setPlatform] = useState<Platform>('win32')
  const [isMaximized, setIsMaximized] = useState(false)
  const [isWindowFullScreen, setIsWindowFullScreen] = useState(false)
  const [theme, setTheme] = useState<AppSettings['theme']>('dark')
  const [playbackError, setPlaybackError] = useState<string | null>(null)

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false)
  const [isBuffering, setIsBuffering] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [bufferedEnd, setBufferedEnd] = useState(0)
  const [volume, setVolume] = useState(1)
  const [isMuted, setIsMuted] = useState(false)
  const [playbackRate, setPlaybackRate] = useState<number>(1)
  const [isPlayerFullscreen, setIsPlayerFullscreen] = useState(false)

  // Controls & scrubbing UI
  const [controlsVisible, setControlsVisible] = useState(true)
  const [activeMenu, setActiveMenu] = useState<ControlMenu>(null)
  const [isDraggingSeek, setIsDraggingSeek] = useState(false)
  const [seekPreviewTime, setSeekPreviewTime] = useState<number | null>(null)
  const [hoverSeek, setHoverSeek] = useState<{
    time: number
    percent: number
  } | null>(null)

  // Subtitles state
  const [subtitles, setSubtitles] = useState<PlayerSubtitleTrack[]>([])
  const [subtitlesLoading, setSubtitlesLoading] = useState(false)
  const [activeSubtitleId, setActiveSubtitleId] = useState<string | null>(null)
  const [activeCueLines, setActiveCueLines] = useState<string[]>([])

  const playerContainerRef = useRef<HTMLDivElement | null>(null)
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null)
  const progressBarRef = useRef<HTMLDivElement | null>(null)
  const controlsBarRef = useRef<HTMLDivElement | null>(null)
  const hideTimerRef = useRef<number | null>(null)
  const clickTimeoutRef = useRef<number | null>(null)
  const isHoveringControlsRef = useRef(false)
  const lastSubtitleIdRef = useRef<string | null>(null)

  const subtitleRequestIdRef = useRef(0)

  const loadSubtitlesForMedia = useCallback(async (nextMedia: PlayerMediaState | null) => {
    const requestId = ++subtitleRequestIdRef.current
    setSubtitles([])
    setActiveSubtitleId(null)
    setActiveCueLines([])
    lastSubtitleIdRef.current = null

    if (!nextMedia || !nextMedia.exists || nextMedia.mode === 'audio') {
      setSubtitlesLoading(false)
      return
    }

    setSubtitlesLoading(true)
    try {
      const tracks = await window.api.getPlayerSubtitles(nextMedia.filePath)
      if (subtitleRequestIdRef.current !== requestId) return
      setSubtitles(tracks)
      if (tracks.length > 0) {
        lastSubtitleIdRef.current = tracks[0].id
      }
    } catch {
      if (subtitleRequestIdRef.current !== requestId) return
      setSubtitles([])
    } finally {
      if (subtitleRequestIdRef.current === requestId) {
        setSubtitlesLoading(false)
      }
    }
  }, [])

  const resetPlaybackState = useCallback(() => {
    setPlaybackError(null)
    setIsPlaying(false)
    setIsBuffering(false)
    setCurrentTime(0)
    setDuration(0)
    setBufferedEnd(0)
    setActiveMenu(null)
    setActiveCueLines([])
  }, [])

  useEffect(() => {
    const init = async () => {
      const [initialMedia, settings, windowState] = await Promise.all([
        window.api.getPlayerMedia(),
        window.api.getSettings(),
        window.api.getWindowState()
      ])

      setMedia(initialMedia)
      setTheme(settings.theme)
      applyThemeMode(settings.theme)
      setPlatform(windowState.platform)
      setIsMaximized(windowState.isMaximized)
      setIsWindowFullScreen(windowState.isFullScreen)
      const appTitle = `YTD Studio${import.meta.env.DEV ? ' [DEV]' : ''}`
      document.title = initialMedia?.title
        ? `${initialMedia.title} — ${appTitle}`
        : `${appTitle} Player`
      void loadSubtitlesForMedia(initialMedia)
    }

    void init()

    const unsubscribeMedia = window.api.onPlayerMediaChanged((nextMedia) => {
      resetPlaybackState()
      setMedia(nextMedia)
      const appTitle = `YTD Studio${import.meta.env.DEV ? ' [DEV]' : ''}`
      document.title = nextMedia.title ? `${nextMedia.title} — ${appTitle}` : `${appTitle} Player`
      void loadSubtitlesForMedia(nextMedia)
    })

    const unsubscribeSettings = window.api.onSettingsChanged((nextSettings) => {
      setTheme(nextSettings.theme)
      applyThemeMode(nextSettings.theme)
    })

    const unsubscribeWindowState = window.api.onWindowStateChange((state) => {
      setIsMaximized(state.isMaximized)
      setIsWindowFullScreen(state.isFullScreen)
    })

    return () => {
      unsubscribeMedia()
      unsubscribeSettings()
      unsubscribeWindowState()
    }
  }, [loadSubtitlesForMedia, resetPlaybackState])

  useEffect(() => {
    if (theme !== 'system') return
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyThemeMode('system')
    mediaQuery.addEventListener('change', onChange)
    return () => mediaQuery.removeEventListener('change', onChange)
  }, [theme])

  // Keep element volume/mute/rate synced when controls change
  useEffect(() => {
    const el = mediaRef.current
    if (!el) return
    el.volume = volume
    el.muted = isMuted
    el.playbackRate = playbackRate
  }, [volume, isMuted, playbackRate])

  // Track fullscreen changes for the player container
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsPlayerFullscreen(document.fullscreenElement === playerContainerRef.current)
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange)
    }
  }, [])

  // Auto-hide video controls during playback
  const bumpControlsVisibility = useCallback(() => {
    setControlsVisible(true)
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
    if (isPlaying && activeMenu === null && !isHoveringControlsRef.current && !isDraggingSeek) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false)
      }, 2400)
    }
  }, [activeMenu, isDraggingSeek, isPlaying])

  useEffect(() => {
    if (!isPlaying || activeMenu !== null || isHoveringControlsRef.current || isDraggingSeek) {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current)
        hideTimerRef.current = null
      }
      return
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false)
    }, 2400)
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current)
      }
    }
  }, [activeMenu, isDraggingSeek, isPlaying])

  // Dismiss open menu on outside pointerdown
  useEffect(() => {
    if (activeMenu === null) return
    const handlePointerDown = (event: PointerEvent) => {
      if (controlsBarRef.current && !controlsBarRef.current.contains(event.target as Node)) {
        setActiveMenu(null)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [activeMenu])

  const activeSubtitleTrack = useMemo(
    () => subtitles.find((t) => t.id === activeSubtitleId) ?? null,
    [activeSubtitleId, subtitles]
  )

  // Read cues from active HTMLTextTrack in hidden mode so our custom HUD renders them cleanly
  useEffect(() => {
    const videoEl = mediaRef.current instanceof HTMLVideoElement ? mediaRef.current : null
    if (!videoEl || !activeSubtitleTrack) return

    const syncTrackListeners = () => {
      const trackList = videoEl.textTracks
      if (!trackList || trackList.length === 0) return undefined

      const tracksArray = Array.from(trackList)
      const matchedTrack =
        tracksArray.find(
          (t) =>
            t.label === activeSubtitleTrack.label && t.language === activeSubtitleTrack.language
        ) ?? tracksArray[tracksArray.length - 1]

      for (const t of tracksArray) {
        t.mode = t === matchedTrack ? 'hidden' : 'disabled'
      }

      const updateCues = () => {
        const cues = matchedTrack.activeCues
          ? Array.from(matchedTrack.activeCues).map(cueToDisplayText).filter(Boolean)
          : []
        setActiveCueLines(cues)
      }

      updateCues()
      matchedTrack.addEventListener('cuechange', updateCues)
      return () => {
        matchedTrack.removeEventListener('cuechange', updateCues)
      }
    }

    let cleanupTrack = syncTrackListeners()

    const onAddTrack = () => {
      cleanupTrack?.()
      cleanupTrack = syncTrackListeners()
    }

    videoEl.textTracks.addEventListener('addtrack', onAddTrack)
    return () => {
      cleanupTrack?.()
      videoEl.textTracks.removeEventListener('addtrack', onAddTrack)
    }
  }, [activeSubtitleTrack])

  const togglePlayPause = useCallback(() => {
    const el = mediaRef.current
    if (!el) return
    if (el.paused) {
      void el.play().catch(() => {})
    } else {
      el.pause()
    }
    bumpControlsVisibility()
  }, [bumpControlsVisibility])

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      const el = mediaRef.current
      if (!el) return
      const maxTime = Number.isFinite(el.duration) ? el.duration : duration
      const next = Math.min(Math.max(0, el.currentTime + deltaSeconds), maxTime)
      el.currentTime = next
      setCurrentTime(next)
      bumpControlsVisibility()
    },
    [bumpControlsVisibility, duration]
  )

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev
      if (!next && volume === 0) {
        setVolume(0.5)
      }
      return next
    })
    bumpControlsVisibility()
  }, [bumpControlsVisibility, volume])

  const toggleFullscreen = useCallback(() => {
    const container = playerContainerRef.current
    if (!container) return
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else {
      void container.requestFullscreen().catch(() => {})
    }
    bumpControlsVisibility()
  }, [bumpControlsVisibility])

  const togglePictureInPicture = useCallback(() => {
    const el = mediaRef.current
    if (!(el instanceof HTMLVideoElement)) return
    if (document.pictureInPictureElement) {
      void document.exitPictureInPicture().catch(() => {})
    } else if (document.pictureInPictureEnabled) {
      void el.requestPictureInPicture().catch(() => {})
    }
  }, [])

  const selectSubtitleTrack = useCallback((trackId: string | null) => {
    if (trackId !== null) {
      lastSubtitleIdRef.current = trackId
    }
    setActiveCueLines([])
    setActiveSubtitleId(trackId)
  }, [])

  const toggleSubtitlesEnabled = useCallback(() => {
    setActiveCueLines([])
    if (activeSubtitleId !== null) {
      lastSubtitleIdRef.current = activeSubtitleId
      setActiveSubtitleId(null)
      return
    }
    const fallbackId =
      lastSubtitleIdRef.current && subtitles.some((t) => t.id === lastSubtitleIdRef.current)
        ? lastSubtitleIdRef.current
        : (subtitles[0]?.id ?? null)
    if (fallbackId) {
      lastSubtitleIdRef.current = fallbackId
      setActiveSubtitleId(fallbackId)
    }
  }, [activeSubtitleId, subtitles])

  const handleLoadExternalSubtitle = useCallback(async () => {
    const picked = await window.api.pickPlayerSubtitle()
    if (!picked) return
    setSubtitles((prev) => {
      if (prev.some((item) => item.id === picked.id)) {
        return prev
      }
      return [...prev, picked]
    })
    lastSubtitleIdRef.current = picked.id
    setActiveCueLines([])
    setActiveSubtitleId(picked.id)
    setActiveMenu(null)
  }, [])

  const handleOpenMedia = useCallback(async () => {
    const filePath = await window.api.pickPlayerMedia()
    if (filePath) {
      await window.api.runPlayer(filePath)
    }
  }, [])

  // Seek bar pointer interaction
  const computeSeekPosition = useCallback(
    (clientX: number) => {
      const bar = progressBarRef.current
      if (!bar || duration <= 0) return { time: 0, percent: 0 }
      const rect = bar.getBoundingClientRect()
      const ratio =
        rect.width > 0 ? Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1) : 0
      return {
        time: ratio * duration,
        percent: ratio * 100
      }
    },
    [duration]
  )

  const handleSeekPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (duration <= 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const { time } = computeSeekPosition(event.clientX)
    setIsDraggingSeek(true)
    setSeekPreviewTime(time)
  }

  const handleSeekPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const pos = computeSeekPosition(event.clientX)
    setHoverSeek(pos)
    if (isDraggingSeek) {
      setSeekPreviewTime(pos.time)
    }
  }

  const handleSeekPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSeek) return
    const { time } = computeSeekPosition(event.clientX)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setIsDraggingSeek(false)
    setSeekPreviewTime(null)
    if (mediaRef.current) {
      mediaRef.current.currentTime = time
      setCurrentTime(time)
    }
  }

  const handleVideoSurfaceClick = () => {
    if (activeMenu !== null) {
      setActiveMenu(null)
      return
    }
    if (clickTimeoutRef.current !== null) {
      window.clearTimeout(clickTimeoutRef.current)
      clickTimeoutRef.current = null
    }
    clickTimeoutRef.current = window.setTimeout(() => {
      clickTimeoutRef.current = null
      togglePlayPause()
    }, 170)
  }

  const handleVideoSurfaceDoubleClick = () => {
    if (clickTimeoutRef.current !== null) {
      window.clearTimeout(clickTimeoutRef.current)
      clickTimeoutRef.current = null
    }
    toggleFullscreen()
  }

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (activeMenu !== null) {
          setActiveMenu(null)
        } else if (document.fullscreenElement) {
          void document.exitFullscreen()
        } else {
          void window.api.closeWindow()
        }
        return
      }

      const target = event.target as HTMLElement | null
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        return
      }

      const lower = event.key.toLowerCase()

      if (event.key === ' ' || lower === 'k') {
        if (target instanceof HTMLButtonElement && event.key === ' ') return
        event.preventDefault()
        togglePlayPause()
      } else if (lower === 'm') {
        toggleMute()
      } else if (lower === 'c') {
        toggleSubtitlesEnabled()
        bumpControlsVisibility()
      } else if (lower === 'f' && media?.mode !== 'audio') {
        toggleFullscreen()
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        seekBy(-5)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        seekBy(5)
      } else if (lower === 'j') {
        seekBy(-10)
      } else if (lower === 'l') {
        seekBy(10)
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setIsMuted(false)
        setVolume((v) => Math.min(1, Number((v + 0.05).toFixed(2))))
        bumpControlsVisibility()
      } else if (event.key === 'ArrowDown') {
        event.preventDefault()
        setVolume((v) => Math.max(0, Number((v - 0.05).toFixed(2))))
        bumpControlsVisibility()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [
    activeMenu,
    bumpControlsVisibility,
    media?.mode,
    seekBy,
    toggleFullscreen,
    toggleMute,
    togglePlayPause,
    toggleSubtitlesEnabled
  ])

  const isMac = platform === 'darwin'
  const isAudio = media?.mode === 'audio'
  const hasError = media ? !media.exists || playbackError !== null : false
  const displayedTime = isDraggingSeek && seekPreviewTime !== null ? seekPreviewTime : currentTime
  const progressPercent = duration > 0 ? Math.min(100, (displayedTime / duration) * 100) : 0
  const bufferedPercent = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0
  const effectiveVolume = isMuted ? 0 : volume
  const showHud = controlsVisible || !isPlaying || activeMenu !== null

  const VolumeIcon = effectiveVolume === 0 ? VolumeX : effectiveVolume < 0.5 ? Volume1 : Volume2

  const renderSeekBar = (compact = false) => (
    <div
      ref={progressBarRef}
      role="slider"
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(displayedTime)}
      tabIndex={0}
      onPointerDown={handleSeekPointerDown}
      onPointerMove={handleSeekPointerMove}
      onPointerUp={handleSeekPointerUp}
      onPointerLeave={() => {
        if (!isDraggingSeek) setHoverSeek(null)
      }}
      className={`group/seek relative flex w-full cursor-pointer items-center touch-none ${
        compact ? 'h-4' : 'h-5'
      }`}
    >
      {hoverSeek && duration > 0 && (
        <div
          className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded bg-zinc-900/95 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white shadow ring-1 ring-white/15 tabular-nums"
          style={{
            left: `${Math.min(Math.max(hoverSeek.percent, 4), 96)}%`
          }}
        >
          {formatTime(hoverSeek.time)}
        </div>
      )}

      <div
        className={`relative w-full overflow-hidden rounded-full transition-all duration-150 ${
          isAudio
            ? 'h-1.5 bg-muted-foreground/25 group-hover/seek:h-2'
            : 'h-1 bg-white/25 group-hover/seek:h-1.5'
        }`}
      >
        <div
          className={`absolute inset-y-0 left-0 rounded-full ${
            isAudio ? 'bg-muted-foreground/35' : 'bg-white/35'
          }`}
          style={{ width: `${bufferedPercent}%` }}
        />
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-primary"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div
        className={`pointer-events-none absolute -translate-x-1/2 rounded-full bg-primary shadow-md ring-2 ring-white/90 transition-transform duration-150 ${
          isDraggingSeek ? 'h-3.5 w-3.5 scale-110' : 'h-3 w-3 scale-0 group-hover/seek:scale-100'
        }`}
        style={{ left: `${progressPercent}%` }}
      />
    </div>
  )

  return (
    <div className="flex h-screen select-none flex-col overflow-hidden bg-background text-foreground">
      {/* Window Titlebar */}
      <div className="app-drag relative z-30 flex h-9 shrink-0 items-center justify-between border-b bg-background/95">
        <div
          className={`flex min-w-0 items-center gap-2 ${
            isMac && !isWindowFullScreen ? 'pl-[76px]' : 'pl-3'
          }`}
        >
          <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-primary/15 text-primary">
            {isAudio ? <Music className="h-3 w-3" /> : <Film className="h-3 w-3" />}
          </div>
          <span
            className="truncate text-xs font-medium text-foreground"
            title={media?.title ?? 'YTD Studio Player'}
          >
            {media?.title ?? 'YTD Studio Player'}
          </span>
          {media?.uploader && (
            <span className="hidden truncate text-xs text-muted-foreground sm:inline">
              • {media.uploader}
            </span>
          )}
        </div>

        <div className="app-no-drag ml-2 flex h-full shrink-0 items-center">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
            onClick={() => void handleOpenMedia()}
            title="Open a video or audio file"
          >
            <FilePlus className="mr-1 h-3 w-3" />
            Open
          </Button>
          {media && (
            <div className="mr-1 flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                onClick={() => void window.api.showInFolder(media.filePath)}
                title="Show in folder"
              >
                <FolderOpen className="mr-1 h-3 w-3" />
                Folder
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                onClick={() => void window.api.openPath(media.filePath)}
                title="Open in external player"
              >
                <ExternalLink className="mr-1 h-3 w-3" />
                External
              </Button>
            </div>
          )}

          {!isMac && (
            <>
              <button
                type="button"
                onClick={() => void window.api.minimizeWindow()}
                aria-label="Minimize"
                title="Minimize"
                className="inline-flex h-full w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void window.api.toggleMaximizeWindow()}
                aria-label={isMaximized ? 'Restore' : 'Maximize'}
                title={isMaximized ? 'Restore' : 'Maximize'}
                className="inline-flex h-full w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {isMaximized ? (
                  <Copy className="h-3 w-3 -scale-x-100" />
                ) : (
                  <Square className="h-3 w-3" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void window.api.closeWindow()}
                aria-label="Close"
                title="Close"
                className="inline-flex h-full w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-destructive hover:text-destructive-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Media Viewport */}
      <div
        ref={playerContainerRef}
        onMouseMove={bumpControlsVisibility}
        onMouseLeave={() => {
          if (isPlaying && activeMenu === null && !isDraggingSeek) {
            setControlsVisible(false)
          }
        }}
        className={`relative flex flex-1 min-h-0 items-center justify-center overflow-hidden ${
          isAudio ? 'bg-background' : 'bg-black'
        } ${!isAudio && !showHud && !hasError ? 'cursor-none' : ''}`}
      >
        {!media ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <Film className="h-10 w-10 text-muted-foreground/40" />
            <div>
              <p className="text-sm font-medium">Your player is ready</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Open a video or audio file to start playback.
              </p>
            </div>
            <Button type="button" size="sm" onClick={() => void handleOpenMedia()}>
              <FilePlus className="mr-1.5 h-3.5 w-3.5" />
              Open media
            </Button>
          </div>
        ) : hasError ? (
          <div className="mx-6 flex max-w-md flex-col items-center rounded-xl border bg-card p-6 text-center shadow-lg">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2 className="text-sm font-semibold text-foreground">
              {!media.exists
                ? 'Media file not found'
                : 'Unable to play this file in the built-in player'}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {!media.exists
                ? 'The file may have been moved, renamed, or deleted.'
                : (playbackError ??
                  'This codec or container format may not be supported by the built-in player.')}
            </p>
            <p className="mt-3 w-full break-all rounded-md bg-muted px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground select-text">
              {media.filePath}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {media.exists && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void window.api.openPath(media.filePath)}
                >
                  <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                  Open in External Player
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void window.api.showInFolder(media.filePath)}
              >
                <FolderOpen className="mr-1.5 h-3.5 w-3.5" />
                Show in Folder
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void window.api.closeWindow()}
              >
                Close
              </Button>
            </div>
          </div>
        ) : isAudio ? (
          <div className="flex w-full max-w-lg flex-col items-center gap-6 px-6">
            <audio
              key={media.mediaUrl}
              ref={(node) => {
                mediaRef.current = node
              }}
              src={media.mediaUrl}
              autoPlay
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onWaiting={() => setIsBuffering(true)}
              onPlaying={() => {
                setIsBuffering(false)
                setIsPlaying(true)
              }}
              onCanPlay={() => setIsBuffering(false)}
              onLoadedMetadata={(e) => {
                e.currentTarget.volume = volume
                e.currentTarget.muted = isMuted
                e.currentTarget.playbackRate = playbackRate
                setDuration(e.currentTarget.duration || 0)
              }}
              onTimeUpdate={(e) => {
                if (!isDraggingSeek) {
                  setCurrentTime(e.currentTarget.currentTime)
                }
              }}
              onProgress={(e) => {
                const { buffered } = e.currentTarget
                if (buffered.length > 0) {
                  setBufferedEnd(buffered.end(buffered.length - 1))
                }
              }}
              onEnded={() => setIsPlaying(false)}
              onError={() =>
                setPlaybackError('The built-in player could not decode this audio format.')
              }
            />

            <div className="w-full rounded-2xl border bg-card/80 p-6 shadow-xl backdrop-blur">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="relative flex h-44 w-44 items-center justify-center overflow-hidden rounded-2xl border bg-muted shadow-lg">
                  {media.thumbnail ? (
                    <img
                      src={media.thumbnail}
                      alt={media.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Music className="h-14 w-14 text-muted-foreground" />
                  )}
                </div>

                <div className="min-w-0 max-w-full space-y-0.5">
                  <h2 className="truncate text-sm font-semibold text-foreground">{media.title}</h2>
                  {media.uploader && (
                    <p className="truncate text-xs text-muted-foreground">{media.uploader}</p>
                  )}
                </div>

                <div className="w-full space-y-1.5 pt-1">
                  {renderSeekBar(true)}
                  <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground tabular-nums">
                    <span>{formatTime(displayedTime)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>

                <div ref={controlsBarRef} className="flex w-full items-center justify-between pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={isMuted ? 'Unmute' : 'Mute'}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <VolumeIcon className="h-4 w-4" />
                    </button>
                    <input
                      type="range"
                      aria-label="Volume"
                      min={0}
                      max={1}
                      step={0.01}
                      value={effectiveVolume}
                      onChange={(e) => {
                        const nextVol = Number(e.target.value)
                        setVolume(nextVol)
                        setIsMuted(nextVol === 0)
                      }}
                      className="h-1 w-20 cursor-pointer accent-primary"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 rounded-full"
                      onClick={() => seekBy(-10)}
                      title="Rewind 10s"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      className="h-11 w-11 rounded-full shadow-md"
                      onClick={togglePlayPause}
                      title={isPlaying ? 'Pause' : 'Play'}
                    >
                      {isBuffering ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="h-5 w-5 fill-current" />
                      ) : (
                        <Play className="ml-0.5 h-5 w-5 fill-current" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 rounded-full"
                      onClick={() => seekBy(10)}
                      title="Forward 10s"
                    >
                      <RotateCw className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="relative">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 font-mono text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => setActiveMenu((m) => (m === 'speed' ? null : 'speed'))}
                      title="Playback speed"
                    >
                      {playbackRate}x
                    </Button>
                    {activeMenu === 'speed' && (
                      <div className="absolute right-0 bottom-full z-40 mb-2 w-28 rounded-xl border bg-popover p-1 shadow-xl">
                        {PLAYBACK_RATES.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => {
                              setPlaybackRate(rate)
                              setActiveMenu(null)
                            }}
                            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs text-popover-foreground transition-colors hover:bg-accent"
                          >
                            <span className="font-mono">{rate}x</span>
                            {playbackRate === rate && (
                              <Check className="h-3.5 w-3.5 text-primary" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Video Element */}
            <video
              key={media.mediaUrl}
              ref={(node) => {
                mediaRef.current = node
              }}
              src={media.mediaUrl}
              autoPlay
              playsInline
              poster={media.thumbnail ?? undefined}
              className="h-full w-full bg-black object-contain outline-none"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onWaiting={() => setIsBuffering(true)}
              onSeeking={() => setIsBuffering(true)}
              onSeeked={() => setIsBuffering(false)}
              onPlaying={() => {
                setIsBuffering(false)
                setIsPlaying(true)
              }}
              onCanPlay={() => setIsBuffering(false)}
              onLoadedMetadata={(e) => {
                e.currentTarget.volume = volume
                e.currentTarget.muted = isMuted
                e.currentTarget.playbackRate = playbackRate
                setDuration(e.currentTarget.duration || 0)
              }}
              onTimeUpdate={(e) => {
                if (!isDraggingSeek) {
                  setCurrentTime(e.currentTarget.currentTime)
                }
              }}
              onProgress={(e) => {
                const { buffered } = e.currentTarget
                if (buffered.length > 0) {
                  setBufferedEnd(buffered.end(buffered.length - 1))
                }
              }}
              onEnded={() => setIsPlaying(false)}
              onError={() =>
                setPlaybackError('The built-in player could not decode this video format or codec.')
              }
            >
              {activeSubtitleTrack && (
                <track
                  key={activeSubtitleTrack.id}
                  kind="subtitles"
                  src={activeSubtitleTrack.src}
                  srcLang={activeSubtitleTrack.language}
                  label={activeSubtitleTrack.label}
                  default
                />
              )}
            </video>

            {/* Interactive Click Surface (Play/Pause & Double-Click Fullscreen) */}
            <div
              onClick={handleVideoSurfaceClick}
              onDoubleClick={handleVideoSurfaceDoubleClick}
              className="absolute inset-0 z-10"
            />

            {/* Fullscreen Top Overlay Bar */}
            {isPlayerFullscreen && (
              <div
                className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/40 to-transparent px-5 py-4 transition-opacity duration-200 ${
                  showHud ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <div className="min-w-0 pr-4">
                  <p className="truncate text-sm font-medium text-white drop-shadow">
                    {media.title}
                  </p>
                  {media.uploader && (
                    <p className="truncate text-xs text-white/70">{media.uploader}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                >
                  <Minimize className="h-3.5 w-3.5" />
                  Exit Fullscreen
                </button>
              </div>
            )}

            {/* Center Buffering / Paused Overlay */}
            {(isBuffering || !isPlaying) && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                {isBuffering ? (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md">
                    <Loader2 className="h-7 w-7 animate-spin" />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      togglePlayPause()
                    }}
                    aria-label="Play video"
                    className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full bg-black/55 text-white shadow-2xl ring-1 ring-white/20 backdrop-blur-md transition-transform hover:scale-105 hover:bg-black/75"
                  >
                    <Play className="ml-1 h-7 w-7 fill-current" />
                  </button>
                )}
              </div>
            )}

            {/* Custom Subtitle Overlay */}
            {activeSubtitleTrack && activeCueLines.length > 0 && (
              <div
                className={`pointer-events-none absolute inset-x-6 z-20 flex flex-col items-center gap-1 text-center transition-[bottom] duration-200 ${
                  showHud ? 'bottom-24' : 'bottom-7'
                }`}
              >
                {activeCueLines.map((cueText, idx) => (
                  <span
                    key={idx}
                    className="max-w-3xl whitespace-pre-line rounded-md bg-black/75 px-3 py-1 text-sm font-medium leading-snug text-white shadow-lg backdrop-blur-xs sm:text-base"
                  >
                    {cueText}
                  </span>
                ))}
              </div>
            )}

            {/* Bottom Gradient & Custom Video Controls */}
            <div
              ref={controlsBarRef}
              onMouseEnter={() => {
                isHoveringControlsRef.current = true
                setControlsVisible(true)
              }}
              onMouseLeave={() => {
                isHoveringControlsRef.current = false
                bumpControlsVisibility()
              }}
              className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pt-10 pb-3 transition-opacity duration-200 ${
                showHud ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
              }`}
            >
              {/* Seek Progress Track */}
              {renderSeekBar(false)}

              {/* Control Buttons Row */}
              <div className="mt-1 flex items-center justify-between gap-2 text-white">
                {/* Left Controls */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={togglePlayPause}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15"
                  >
                    {isPlaying ? (
                      <Pause className="h-4 w-4 fill-current" />
                    ) : (
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => seekBy(-10)}
                    aria-label="Rewind 10 seconds"
                    title="Rewind 10s (J)"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => seekBy(10)}
                    aria-label="Forward 10 seconds"
                    title="Forward 10s (L)"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white"
                  >
                    <RotateCw className="h-4 w-4" />
                  </button>

                  {/* Volume Control */}
                  <div className="group/vol flex items-center gap-1.5 pl-0.5">
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={isMuted ? 'Unmute' : 'Mute'}
                      title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white"
                    >
                      <VolumeIcon className="h-4 w-4" />
                    </button>
                    <input
                      type="range"
                      aria-label="Volume"
                      min={0}
                      max={1}
                      step={0.01}
                      value={effectiveVolume}
                      onChange={(e) => {
                        const nextVol = Number(e.target.value)
                        setVolume(nextVol)
                        setIsMuted(nextVol === 0)
                      }}
                      className="h-1 w-16 cursor-pointer accent-primary sm:w-20"
                    />
                  </div>

                  {/* Time Display */}
                  <span className="ml-2 font-mono text-xs text-white/90 tabular-nums">
                    {formatTime(displayedTime)}
                    <span className="text-white/50"> / {formatTime(duration)}</span>
                  </span>
                </div>

                {/* Right Controls */}
                <div className="flex items-center gap-1">
                  {/* Subtitles Menu & Toggle */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveMenu((m) => (m === 'subtitles' ? null : 'subtitles'))}
                      aria-label="Subtitles"
                      aria-expanded={activeMenu === 'subtitles'}
                      title="Subtitles (C)"
                      className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors ${
                        activeSubtitleTrack
                          ? 'bg-primary/25 text-white ring-1 ring-primary/60 hover:bg-primary/35'
                          : 'text-white/85 hover:bg-white/15 hover:text-white'
                      }`}
                    >
                      <Captions className="h-4 w-4" />
                      {activeSubtitleTrack && (
                        <span className="hidden max-w-20 truncate text-[11px] sm:inline">
                          {activeSubtitleTrack.language !== 'und'
                            ? activeSubtitleTrack.language.toUpperCase()
                            : activeSubtitleTrack.label}
                        </span>
                      )}
                    </button>

                    {activeMenu === 'subtitles' && (
                      <div className="absolute right-0 bottom-full z-40 mb-2.5 w-64 overflow-hidden rounded-xl border border-white/15 bg-zinc-950/95 text-white shadow-2xl backdrop-blur-md">
                        {/* Header with Activate / Deactivate Switch */}
                        <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
                          <span className="text-xs font-semibold text-white/90">Subtitles</span>
                          <button
                            type="button"
                            disabled={subtitles.length === 0}
                            onClick={toggleSubtitlesEnabled}
                            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                              activeSubtitleTrack
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-white/10 text-white/75 hover:bg-white/20'
                            }`}
                          >
                            {activeSubtitleTrack ? 'Active' : 'Off'}
                          </button>
                        </div>

                        {/* Track Selector List */}
                        <div className="max-h-52 overflow-y-auto p-1">
                          <button
                            type="button"
                            onClick={() => {
                              selectSubtitleTrack(null)
                              setActiveMenu(null)
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-white/90 transition-colors hover:bg-white/10"
                          >
                            <span>Off</span>
                            {activeSubtitleId === null && (
                              <Check className="h-3.5 w-3.5 text-primary" />
                            )}
                          </button>

                          {subtitlesLoading ? (
                            <div className="flex items-center gap-2 px-2.5 py-2 text-xs text-white/60">
                              <Skeleton className="h-3 w-3 rounded-full" />
                              <Skeleton className="h-3 w-28" />
                            </div>
                          ) : subtitles.length === 0 ? (
                            <div className="px-2.5 py-2 text-[11px] text-white/55">
                              No embedded or local subtitles found.
                            </div>
                          ) : (
                            subtitles.map((track) => {
                              const isSelected = track.id === activeSubtitleId
                              return (
                                <button
                                  key={track.id}
                                  type="button"
                                  onClick={() => {
                                    selectSubtitleTrack(track.id)
                                    setActiveMenu(null)
                                  }}
                                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-white/90 transition-colors hover:bg-white/10"
                                >
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">{track.label}</p>
                                    <p className="truncate text-[10px] text-white/50">
                                      {track.source === 'embedded' ? 'Embedded' : 'File'}
                                      {track.language && track.language !== 'und'
                                        ? ` • ${track.language}`
                                        : ''}
                                    </p>
                                  </div>
                                  {isSelected && (
                                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                                  )}
                                </button>
                              )
                            })
                          )}
                        </div>

                        {/* Load External Subtitle File */}
                        <div className="border-t border-white/10 p-1">
                          <button
                            type="button"
                            onClick={() => void handleLoadExternalSubtitle()}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                          >
                            <FilePlus className="h-3.5 w-3.5 text-white/70" />
                            <span>Load subtitle file...</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Playback Speed */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveMenu((m) => (m === 'speed' ? null : 'speed'))}
                      aria-label="Playback speed"
                      aria-expanded={activeMenu === 'speed'}
                      title="Playback speed"
                      className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-white/85 transition-colors hover:bg-white/15 hover:text-white"
                    >
                      <Gauge className="h-3.5 w-3.5" />
                      <span className="font-mono text-[11px]">{playbackRate}x</span>
                    </button>

                    {activeMenu === 'speed' && (
                      <div className="absolute right-0 bottom-full z-40 mb-2.5 w-32 rounded-xl border border-white/15 bg-zinc-950/95 p-1 text-white shadow-2xl backdrop-blur-md">
                        <div className="px-2.5 py-1 text-[11px] font-semibold text-white/60">
                          Speed
                        </div>
                        {PLAYBACK_RATES.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => {
                              setPlaybackRate(rate)
                              setActiveMenu(null)
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-white/90 transition-colors hover:bg-white/10"
                          >
                            <span className="font-mono">{rate}x</span>
                            {playbackRate === rate && (
                              <Check className="h-3.5 w-3.5 text-primary" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Picture in Picture */}
                  {document.pictureInPictureEnabled && (
                    <button
                      type="button"
                      onClick={togglePictureInPicture}
                      aria-label="Picture in Picture"
                      title="Picture in Picture"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white"
                    >
                      <PictureInPicture2 className="h-4 w-4" />
                    </button>
                  )}

                  {/* Fullscreen */}
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={isPlayerFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                    title={isPlayerFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white"
                  >
                    {isPlayerFullscreen ? (
                      <Minimize className="h-4 w-4" />
                    ) : (
                      <Maximize className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
