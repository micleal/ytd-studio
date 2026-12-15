import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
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
  SkipBack,
  SkipForward,
  Square,
  Volume1,
  Volume2,
  VolumeX,
  X
} from 'lucide-react'
import type {
  AppSettings,
  MediaPayload,
  PlayerMediaPlaylist,
  PlayerMediaState,
  PlayerSubtitleTrack
} from '@ytd/shared'
import { Button } from '@ytd/ui/components/button'
import { Player } from '@/components/player/Player'
import { PlaylistMenu, type PlaylistLoopMode } from '@/components/player/PlaylistMenu'
import { SubtitlesMenu } from '@/components/player/SubtitlesMenu'

type Platform = Awaited<ReturnType<Window['api']['getWindowState']>>['platform']
type ControlMenu = 'subtitles' | 'speed' | 'playlist' | null

function normalizeMediaPathForCompare(filePath: string): string {
  return filePath.replace(/\\/g, '/').toLowerCase()
}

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
  const [seekPreview, setSeekPreview] = useState<{ mediaUrl: string; thumbnail: string | null; ready: boolean } | null>(null)
  const seekThumbnail = seekPreview && seekPreview.mediaUrl === media?.mediaUrl ? seekPreview.thumbnail : null
  const seekPreviewReady = Boolean(seekPreview && seekPreview.mediaUrl === media?.mediaUrl && seekPreview.ready)

  // Subtitles state
  const [subtitles, setSubtitles] = useState<PlayerSubtitleTrack[]>([])
  const [subtitlesLoading, setSubtitlesLoading] = useState(false)
  const [activeSubtitleId, setActiveSubtitleId] = useState<string | null>(null)
  const [subtitleFontSize, setSubtitleFontSize] = useState(16)
  const [subtitleBackgroundEnabled, setSubtitleBackgroundEnabled] = useState(true)
  const [subtitleColor, setSubtitleColor] = useState<'white' | 'yellow'>('white')
  const [subtitlePreferencesLoaded, setSubtitlePreferencesLoaded] = useState(false)

  // Playlist state
  const [playlists, setPlaylists] = useState<PlayerMediaPlaylist[]>([])
  const [activePlaylist, setActivePlaylist] = useState<PlayerMediaPlaylist | null>(null)
  const [loopMode, setLoopMode] = useState<PlaylistLoopMode>('none')
  const [shuffleEnabled, setShuffleEnabled] = useState(false)
  const activePlaylistRef = useRef<PlayerMediaPlaylist | null>(null)
  activePlaylistRef.current = activePlaylist

  const playerContainerRef = useRef<HTMLDivElement | null>(null)
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null)
  const progressBarRef = useRef<HTMLDivElement | null>(null)
  const controlsBarRef = useRef<HTMLDivElement | null>(null)
  const hideTimerRef = useRef<number | null>(null)
  const clickTimeoutRef = useRef<number | null>(null)
  const isHoveringControlsRef = useRef(false)
  const lastSubtitleIdRef = useRef<string | null>(null)
  const seekPreviewVideoRef = useRef<HTMLVideoElement | null>(null)
  const seekPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const subtitleRequestIdRef = useRef(0)

  const loadSubtitlesForMedia = useCallback(async (nextMedia: PlayerMediaState | null) => {
    const requestId = ++subtitleRequestIdRef.current
    setSubtitles([])
    setActiveSubtitleId(null)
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
        setActiveSubtitleId(tracks[0].id)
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
  }, [])

  useEffect(() => {
    const syncPlaylistForMedia = async (nextMedia: PlayerMediaState | null) => {
      if (!nextMedia) return
      const current = activePlaylistRef.current
      const nextNorm = normalizeMediaPathForCompare(nextMedia.filePath)
      if (current?.medias.some((item) => normalizeMediaPathForCompare(item.filepath) === nextNorm)) {
        return
      }
      const matched = await window.api.getPlayerMediaPlaylist(nextMedia.filePath)
      if (matched) {
        setActivePlaylist(matched)
      }
    }

    const init = async () => {
      const [initialMedia, settings, windowState, savedPlaylists] = await Promise.all([
        window.api.getPlayerMedia(),
        window.api.getSettings(),
        window.api.getWindowState(),
        window.api.getPlayerPlaylists()
      ])

      setMedia(initialMedia)
      setPlaylists(savedPlaylists)
      setTheme(settings.theme)
      setSubtitleFontSize(settings.subtitleFontSize)
      setSubtitleBackgroundEnabled(settings.subtitleBackgroundEnabled)
      setSubtitleColor(settings.subtitleColor)
      setSubtitlePreferencesLoaded(true)
      applyThemeMode(settings.theme)
      setPlatform(windowState.platform)
      setIsMaximized(windowState.isMaximized)
      setIsWindowFullScreen(windowState.isFullScreen)
      const appTitle = `YTD Studio${import.meta.env.DEV ? ' [DEV]' : ''}`
      document.title = initialMedia?.title
        ? `${initialMedia.title} — ${appTitle}`
        : `${appTitle} Player`
      void loadSubtitlesForMedia(initialMedia)
      void syncPlaylistForMedia(initialMedia)
    }

    void init()

    const unsubscribeMedia = window.api.onPlayerMediaChanged((nextMedia) => {
      resetPlaybackState()
      setMedia(nextMedia)
      const appTitle = `YTD Studio${import.meta.env.DEV ? ' [DEV]' : ''}`
      document.title = nextMedia.title ? `${nextMedia.title} — ${appTitle}` : `${appTitle} Player`
      void loadSubtitlesForMedia(nextMedia)
      void syncPlaylistForMedia(nextMedia)
    })

    const unsubscribePlaylists = window.api.onPlayerPlaylistsUpdated((nextPlaylists) => {
      setPlaylists(nextPlaylists)
      setActivePlaylist((prev) => {
        if (!prev) return prev
        const updated = nextPlaylists.find((item) => item.id === prev.id)
        return updated ?? prev
      })
    })

    const unsubscribeSettings = window.api.onSettingsChanged((nextSettings) => {
      setTheme(nextSettings.theme)
      setSubtitleFontSize(nextSettings.subtitleFontSize)
      setSubtitleBackgroundEnabled(nextSettings.subtitleBackgroundEnabled)
      setSubtitleColor(nextSettings.subtitleColor)
      applyThemeMode(nextSettings.theme)
    })

    const unsubscribeWindowState = window.api.onWindowStateChange((state) => {
      setIsMaximized(state.isMaximized)
      setIsWindowFullScreen(state.isFullScreen)
    })

    return () => {
      unsubscribeMedia()
      unsubscribePlaylists()
      unsubscribeSettings()
      unsubscribeWindowState()
    }
  }, [loadSubtitlesForMedia, resetPlaybackState])

  useEffect(() => {
    if (!subtitlePreferencesLoaded) return
    const timeout = window.setTimeout(() => {
      void window.api
        .updateSettings({
          subtitleFontSize,
          subtitleBackgroundEnabled,
          subtitleColor
        })
        .catch(() => undefined)
    }, 250)
    return () => window.clearTimeout(timeout)
  }, [subtitleBackgroundEnabled, subtitleColor, subtitleFontSize, subtitlePreferencesLoaded])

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

  useEffect(() => {
    if (!media || media.mode === 'audio' || !media.exists) return

    const video = document.createElement('video')
    video.muted = true
    video.preload = 'metadata'
    video.src = media.mediaUrl
    const captureFrame = () => {
      const canvas = seekPreviewCanvasRef.current
      if (!canvas || video.videoWidth === 0 || video.videoHeight === 0) return
      const scale = Math.min(1, 240 / video.videoWidth)
      canvas.width = Math.round(video.videoWidth * scale)
      canvas.height = Math.round(video.videoHeight * scale)
      const context = canvas.getContext('2d')
      if (!context) return
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      try {
        setSeekPreview({ mediaUrl: media.mediaUrl, thumbnail: canvas.toDataURL('image/jpeg', 0.78), ready: true })
      } catch {
        setSeekPreview({ mediaUrl: media.mediaUrl, thumbnail: null, ready: true })
      }
    }
    video.addEventListener('seeked', captureFrame)
    const handleMetadata = () => setSeekPreview((current) => ({
      mediaUrl: media.mediaUrl,
      thumbnail: current?.mediaUrl === media.mediaUrl ? current.thumbnail : null,
      ready: true
    }))
    video.addEventListener('loadedmetadata', handleMetadata, { once: true })
    seekPreviewVideoRef.current = video
    return () => {
      video.pause()
      video.removeEventListener('seeked', captureFrame)
      video.removeEventListener('loadedmetadata', handleMetadata)
      video.removeAttribute('src')
      video.load()
      seekPreviewVideoRef.current = null
    }
  }, [media])

  useEffect(() => {
    if (!hoverSeek || duration <= 0 || !seekPreviewReady) return
    const video = seekPreviewVideoRef.current
    if (!video || video.readyState < HTMLMediaElement.HAVE_METADATA) return
    const frameTime = Math.min(Math.max(hoverSeek.time, 0), Math.max(0, duration - 0.1))
    if (Math.abs(video.currentTime - frameTime) < 0.15) return
    video.currentTime = frameTime
  }, [duration, hoverSeek, seekPreviewReady])

  const handlePgsSubtitleError = useCallback(() => {
    setPlaybackError('Could not load this PGS subtitle track.')
  }, [])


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
    setActiveSubtitleId(trackId)
  }, [])

  const toggleSubtitlesEnabled = useCallback(() => {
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
    setActiveSubtitleId(picked.id)
    setActiveMenu(null)
  }, [])

  const handleOpenMedia = useCallback(async () => {
    const filePath = await window.api.pickPlayerMedia()
    if (filePath) {
      await window.api.runPlayer(filePath)
    }
  }, [])

  const currentPlaylistIndex = useMemo(() => {
    if (!media || !activePlaylist) return -1
    const currentNorm = normalizeMediaPathForCompare(media.filePath)
    return activePlaylist.medias.findIndex(
      (item) => normalizeMediaPathForCompare(item.filepath) === currentNorm
    )
  }, [activePlaylist, media])

  const hasPreviousTrack = useMemo(() => {
    if (!activePlaylist || activePlaylist.medias.length === 0) return false
    if (loopMode === 'all' || shuffleEnabled) return activePlaylist.medias.length > 1
    return currentPlaylistIndex > 0
  }, [activePlaylist, currentPlaylistIndex, loopMode, shuffleEnabled])

  const hasNextTrack = useMemo(() => {
    if (!activePlaylist || activePlaylist.medias.length === 0) return false
    if (loopMode === 'all' || shuffleEnabled) return activePlaylist.medias.length > 1
    return currentPlaylistIndex >= 0
      ? currentPlaylistIndex < activePlaylist.medias.length - 1
      : activePlaylist.medias.length > 0
  }, [activePlaylist, currentPlaylistIndex, loopMode, shuffleEnabled])

  const playPlaylistItem = useCallback((item: MediaPayload) => {
    void window.api.switchPlayerMedia({
      filePath: item.filepath,
      title: item.title,
      uploader: item.uploader ?? item.author,
      thumbnail: item.thumbnail,
      mode: item.mode
    })
  }, [])

  const playAdjacentTrack = useCallback(
    (direction: -1 | 1) => {
      if (!activePlaylist || activePlaylist.medias.length === 0) return
      const items = activePlaylist.medias
      if (direction === 1 && shuffleEnabled && items.length > 1) {
        const candidates = items.filter((_, i) => i !== currentPlaylistIndex)
        const nextItem = candidates[Math.floor(Math.random() * candidates.length)]
        if (nextItem) playPlaylistItem(nextItem)
        return
      }

      const len = items.length
      let nextIndex = currentPlaylistIndex + direction
      if (currentPlaylistIndex < 0) {
        nextIndex = direction === 1 ? 0 : len - 1
      } else if (nextIndex < 0 || nextIndex >= len) {
        if (loopMode !== 'all') return
        nextIndex = (nextIndex + len) % len
      }
      const nextItem = items[nextIndex]
      if (nextItem) playPlaylistItem(nextItem)
    },
    [activePlaylist, currentPlaylistIndex, loopMode, playPlaylistItem, shuffleEnabled]
  )

  const handleMediaEnded = useCallback(() => {
    if (loopMode === 'one' && mediaRef.current) {
      mediaRef.current.currentTime = 0
      void mediaRef.current.play()
      return
    }
    if (hasNextTrack) {
      playAdjacentTrack(1)
      return
    }
    setIsPlaying(false)
  }, [hasNextTrack, loopMode, playAdjacentTrack])

  const persistIfSaved = useCallback(
    async (nextPlaylist: PlayerMediaPlaylist) => {
      setActivePlaylist(nextPlaylist)
      if (playlists.some((p) => p.id === nextPlaylist.id)) {
        await window.api.savePlayerMediaPlaylist(nextPlaylist)
      }
    },
    [playlists]
  )

  const handleAddFilesToPlaylist = useCallback(async () => {
    const picked = await window.api.pickPlayerPlaylistMedia()
    if (picked.length === 0) return

    const baseList = activePlaylist?.medias ?? []
    const existingNorms = new Set(baseList.map((item) => normalizeMediaPathForCompare(item.filepath)))
    const additions = picked.filter((item) => {
      const norm = normalizeMediaPathForCompare(item.filepath)
      if (existingNorms.has(norm)) return false
      existingNorms.add(norm)
      return true
    })

    let seeded = [...baseList]
    if (!activePlaylist && media) {
      const currentNorm = normalizeMediaPathForCompare(media.filePath)
      if (!existingNorms.has(currentNorm)) {
        seeded.push({
          filepath: media.filePath,
          title: media.title,
          uploader: media.uploader ?? undefined,
          thumbnail: media.thumbnail,
          mode: media.mode
        })
      }
    }
    seeded = [...seeded, ...additions]

    const nextPlaylist: PlayerMediaPlaylist = activePlaylist
      ? { ...activePlaylist, medias: seeded }
      : { id: 'session-queue', label: 'Queue', src: 'session', medias: seeded }

    await persistIfSaved(nextPlaylist)
    if (!media && seeded[0]) {
      playPlaylistItem(seeded[0])
    }
  }, [activePlaylist, media, persistIfSaved, playPlaylistItem])

  const handleAddCurrentMediaToPlaylist = useCallback(async () => {
    if (!media) return
    const currentItem: MediaPayload = {
      filepath: media.filePath,
      title: media.title,
      uploader: media.uploader ?? undefined,
      thumbnail: media.thumbnail,
      mode: media.mode
    }
    const baseList = activePlaylist?.medias ?? []
    const norm = normalizeMediaPathForCompare(media.filePath)
    if (baseList.some((item) => normalizeMediaPathForCompare(item.filepath) === norm)) return

    const nextPlaylist: PlayerMediaPlaylist = activePlaylist
      ? { ...activePlaylist, medias: [...baseList, currentItem] }
      : { id: 'session-queue', label: 'Queue', src: 'session', medias: [currentItem] }
    await persistIfSaved(nextPlaylist)
  }, [activePlaylist, media, persistIfSaved])

  const handleRemoveTrackFromPlaylist = useCallback(
    async (filepath: string) => {
      if (!activePlaylist) return
      const targetNorm = normalizeMediaPathForCompare(filepath)
      const nextMedias = activePlaylist.medias.filter(
        (item) => normalizeMediaPathForCompare(item.filepath) !== targetNorm
      )
      await persistIfSaved({ ...activePlaylist, medias: nextMedias })
    },
    [activePlaylist, persistIfSaved]
  )

  const handleMoveTrackInPlaylist = useCallback(
    async (index: number, direction: -1 | 1) => {
      if (!activePlaylist) return
      const targetIndex = index + direction
      if (targetIndex < 0 || targetIndex >= activePlaylist.medias.length) return
      const nextMedias = [...activePlaylist.medias]
      const [moved] = nextMedias.splice(index, 1)
      if (!moved) return
      nextMedias.splice(targetIndex, 0, moved)
      await persistIfSaved({ ...activePlaylist, medias: nextMedias })
    },
    [activePlaylist, persistIfSaved]
  )

  const handleCreatePlaylist = useCallback(
    async (label: string) => {
      const medias =
        activePlaylist && activePlaylist.medias.length > 0
          ? activePlaylist.medias
          : media
            ? [
                {
                  filepath: media.filePath,
                  title: media.title,
                  uploader: media.uploader ?? undefined,
                  thumbnail: media.thumbnail,
                  mode: media.mode
                }
              ]
            : []
      const created = await window.api.savePlayerMediaPlaylist({
        id: crypto.randomUUID(),
        label,
        src: 'custom',
        medias
      })
      setActivePlaylist(created)
    },
    [activePlaylist, media]
  )

  const handleDeletePlaylist = useCallback(
    async (id: string) => {
      await window.api.deletePlayerMediaPlaylist(id)
      if (activePlaylist?.id === id) {
        setActivePlaylist(null)
      }
    },
    [activePlaylist?.id]
  )

  const handleCycleLoopMode = useCallback(() => {
    setLoopMode((mode) => (mode === 'none' ? 'all' : mode === 'all' ? 'one' : 'none'))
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
      } else if (event.key === '-' || event.key === '_') {
        setSubtitleFontSize((size) => Math.max(12, size - 2))
      } else if (event.key === '+' || event.key === '=') {
        setSubtitleFontSize((size) => Math.min(22, size + 2))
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
      } else if (lower === 'n' && hasNextTrack) {
        playAdjacentTrack(1)
        bumpControlsVisibility()
      } else if (lower === 'p' && hasPreviousTrack) {
        playAdjacentTrack(-1)
        bumpControlsVisibility()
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
    hasNextTrack,
    hasPreviousTrack,
    media?.mode,
    playAdjacentTrack,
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
          className="pointer-events-none absolute bottom-full z-50 mb-2 -translate-x-1/2 rounded-lg border border-white/15 bg-zinc-950 p-1.5 text-white shadow-xl"
          style={{
            left: `${Math.min(Math.max(hoverSeek.percent, 4), 96)}%`
          }}
        >
          {seekThumbnail && (
            <img src={seekThumbnail} alt="" className="mb-1 block max-h-28 w-40 rounded object-contain" />
          )}
          <span className="block text-center font-mono text-[10px] font-medium tabular-nums">
            {formatTime(hoverSeek.time)}
          </span>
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
      <canvas ref={seekPreviewCanvasRef} className="hidden" aria-hidden="true" />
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
              onEnded={handleMediaEnded}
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
                    {activePlaylist && activePlaylist.medias.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={!hasPreviousTrack}
                        className="h-8 w-8 rounded-full"
                        onClick={() => playAdjacentTrack(-1)}
                        title="Previous track (P)"
                      >
                        <SkipBack className="h-4 w-4" />
                      </Button>
                    )}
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
                    {activePlaylist && activePlaylist.medias.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={!hasNextTrack}
                        className="h-8 w-8 rounded-full"
                        onClick={() => playAdjacentTrack(1)}
                        title="Next track (N)"
                      >
                        <SkipForward className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <PlaylistMenu
                      playlists={playlists}
                      activePlaylist={activePlaylist}
                      currentMedia={media}
                      open={activeMenu === 'playlist'}
                      loopMode={loopMode}
                      shuffleEnabled={shuffleEnabled}
                      onToggleMenu={() =>
                        setActiveMenu((menu) => (menu === 'playlist' ? null : 'playlist'))
                      }
                      onCloseMenu={() => setActiveMenu(null)}
                      onSelectPlaylist={(playlist) => {
                        setActivePlaylist(playlist)
                        if (playlist?.medias[0]) {
                          playPlaylistItem(playlist.medias[0])
                        }
                      }}
                      onPlayTrack={playPlaylistItem}
                      onAddFiles={() => void handleAddFilesToPlaylist()}
                      onAddCurrentMedia={() => void handleAddCurrentMediaToPlaylist()}
                      onRemoveTrack={(filepath) => void handleRemoveTrackFromPlaylist(filepath)}
                      onMoveTrack={(index, dir) => void handleMoveTrackInPlaylist(index, dir)}
                      onCreatePlaylist={(label) => void handleCreatePlaylist(label)}
                      onDeletePlaylist={(id) => void handleDeletePlaylist(id)}
                      onCycleLoopMode={handleCycleLoopMode}
                      onToggleShuffle={() => setShuffleEnabled((prev) => !prev)}
                    />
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
          </div>
        ) : (
          <>
            <Player
              media={media}
              activeSubtitleTrack={activeSubtitleTrack}
              volume={volume}
              muted={isMuted}
              playbackRate={playbackRate}
              subtitleFontSize={subtitleFontSize}
              subtitleBackgroundEnabled={subtitleBackgroundEnabled}
              subtitleColor={subtitleColor}
              subtitleControlsVisible={showHud}
              isDraggingSeek={isDraggingSeek}
              onElementChange={(element) => {
                mediaRef.current = element
              }}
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
              onLoadedMetadata={(video) => setDuration(video.duration || 0)}
              onTimeUpdate={setCurrentTime}
              onProgress={(end) => {
                if (end !== null) setBufferedEnd(end)
              }}
              onEnded={handleMediaEnded}
              onError={() =>
                setPlaybackError('The built-in player could not decode this video format or codec.')
              }
              onSubtitleError={handlePgsSubtitleError}
            />

            {/* Keep the surface above controls for pointer input while the video paints above it. */}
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
                  {activePlaylist && activePlaylist.medias.length > 0 && (
                    <button
                      type="button"
                      disabled={!hasPreviousTrack}
                      onClick={() => playAdjacentTrack(-1)}
                      aria-label="Previous track"
                      title="Previous track (P)"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <SkipBack className="h-4 w-4" />
                    </button>
                  )}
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
                  {activePlaylist && activePlaylist.medias.length > 0 && (
                    <button
                      type="button"
                      disabled={!hasNextTrack}
                      onClick={() => playAdjacentTrack(1)}
                      aria-label="Next track"
                      title="Next track (N)"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <SkipForward className="h-4 w-4" />
                    </button>
                  )}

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
                  <PlaylistMenu
                    playlists={playlists}
                    activePlaylist={activePlaylist}
                    currentMedia={media}
                    open={activeMenu === 'playlist'}
                    loopMode={loopMode}
                    shuffleEnabled={shuffleEnabled}
                    onToggleMenu={() =>
                      setActiveMenu((menu) => (menu === 'playlist' ? null : 'playlist'))
                    }
                    onCloseMenu={() => setActiveMenu(null)}
                    onSelectPlaylist={(playlist) => {
                      setActivePlaylist(playlist)
                      if (playlist?.medias[0]) {
                        playPlaylistItem(playlist.medias[0])
                      }
                    }}
                    onPlayTrack={playPlaylistItem}
                    onAddFiles={() => void handleAddFilesToPlaylist()}
                    onAddCurrentMedia={() => void handleAddCurrentMediaToPlaylist()}
                    onRemoveTrack={(filepath) => void handleRemoveTrackFromPlaylist(filepath)}
                    onMoveTrack={(index, dir) => void handleMoveTrackInPlaylist(index, dir)}
                    onCreatePlaylist={(label) => void handleCreatePlaylist(label)}
                    onDeletePlaylist={(id) => void handleDeletePlaylist(id)}
                    onCycleLoopMode={handleCycleLoopMode}
                    onToggleShuffle={() => setShuffleEnabled((prev) => !prev)}
                  />
                  <SubtitlesMenu
                    tracks={subtitles}
                    activeTrack={activeSubtitleTrack}
                    activeTrackId={activeSubtitleId}
                    backgroundEnabled={subtitleBackgroundEnabled}
                    subtitleColor={subtitleColor}
                    open={activeMenu === 'subtitles'}
                    loading={subtitlesLoading}
                    onToggleMenu={() => setActiveMenu((menu) => (menu === 'subtitles' ? null : 'subtitles'))}
                    onToggleSubtitles={toggleSubtitlesEnabled}
                    onSelectTrack={selectSubtitleTrack}
                    onLoadExternalSubtitle={() => void handleLoadExternalSubtitle()}
                    onCloseMenu={() => setActiveMenu(null)}
                    onBackgroundEnabledChange={setSubtitleBackgroundEnabled}
                    onSubtitleColorChange={setSubtitleColor}
                  />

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
