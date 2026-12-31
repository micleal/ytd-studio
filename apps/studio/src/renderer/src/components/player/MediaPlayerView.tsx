import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";

import type { TaskbarPlaybackState } from "@ytd/shared";
import { MEDIA_PROTOCOL, normalizeMediaPathForCompare } from "@ytd/shared";
import type {
  MediaPayload,
  PlayerMediaPlaylist,
  PlayerMediaState,
  PlayerPreferences,
  PlayerSubtitleTrack,
  PlayerTitleBarStyle,
  PlayerWindowApi,
  PlaylistLoopMode,
  SubtitleColor,
  TaskbarProgressMode,
} from "@ytd/shared";
import { SidebarProvider } from "@ytd/ui/components/sidebar";

import { PlayerAudioView } from "./PlayerAudioView";
import { PlayerEmptyState } from "./PlayerEmptyState";
import { PlayerErrorState } from "./PlayerErrorState";
import { PlayerSeekBar } from "./PlayerSeekBar";
import { PlayerTitleBar } from "./PlayerTitleBar";
import { PlayerVideoControls } from "./PlayerVideoControls";
import { PlayerVideoView } from "./PlayerVideoView";
import { PlaylistSidebar } from "./PlaylistSidebar";

type ControlMenu = "subtitles" | "speed" | "playlist" | null;

function applyThemeMode(themeMode: PlayerPreferences["theme"]): void {
  const root = document.documentElement;
  if (themeMode === "dark") {
    root.classList.add("dark");
  } else if (themeMode === "light") {
    root.classList.remove("dark");
  } else {
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    root.classList.toggle("dark", prefersDark);
  }
}

export interface MediaPlayerViewProps {
  api: PlayerWindowApi;
  appTitle: string;
  defaultPlayerTitle?: string;
  isDev?: boolean;
}

export function MediaPlayerView({
  api,
  appTitle,
  defaultPlayerTitle,
  isDev = false,
}: MediaPlayerViewProps) {
  const [media, setMedia] = useState<PlayerMediaState | null>(null);
  const [platform, setPlatform] = useState<string>("win32");
  const [isMaximized, setIsMaximized] = useState(false);
  const [isWindowFullScreen, setIsWindowFullScreen] = useState(false);
  const [isWindowMoving, setIsWindowMoving] = useState(false);
  const [theme, setTheme] = useState<PlayerPreferences["theme"]>("dark");
  const [playerTitleBarStyle, setPlayerTitleBarStyle] =
    useState<PlayerTitleBarStyle>("overlay");
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isBackward, setIsBackward] = useState(false);
  const [backwardTime, setBackwardTime] = useState(0);
  const [isForward, setIsForward] = useState(false);
  const [forwardTime, setForwardTime] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [transcodeStartOffset, setTranscodeStartOffset] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isPlayerFullscreen, setIsPlayerFullscreen] = useState(false);
  const [isPictureInPicture, setIsPictureInPicture] = useState(false);
  const [musicOnly, setMusicOnly] = useState(false);

  // Controls & scrubbing UI
  const [controlsVisible, setControlsVisible] = useState(true);
  const [activeMenu, setActiveMenu] = useState<ControlMenu>(null);
  const [isDraggingSeek, setIsDraggingSeek] = useState(false);
  const [seekPreviewTime, setSeekPreviewTime] = useState<number | null>(null);
  const [hoverSeek, setHoverSeek] = useState<{
    time: number;
    percent: number;
  } | null>(null);
  const [seekPreview, setSeekPreview] = useState<{
    mediaUrl: string;
    thumbnail: string | null;
    ready: boolean;
  } | null>(null);
  const seekThumbnail =
    seekPreview && seekPreview.mediaUrl === media?.mediaUrl
      ? seekPreview.thumbnail
      : null;
  const seekPreviewReady = Boolean(
    seekPreview &&
    seekPreview.mediaUrl === media?.mediaUrl &&
    seekPreview.ready,
  );
  const audioCardThumbnail = media?.thumbnail ?? seekThumbnail;

  // Subtitles state
  const [subtitles, setSubtitles] = useState<PlayerSubtitleTrack[]>([]);
  const [subtitlesLoading, setSubtitlesLoading] = useState(false);
  const [activeSubtitleId, setActiveSubtitleId] = useState<string | null>(null);
  const [subtitleFontSize, setSubtitleFontSize] = useState(16);
  const [subtitleBackgroundEnabled, setSubtitleBackgroundEnabled] =
    useState(true);
  const [subtitleColor, setSubtitleColor] = useState<SubtitleColor>("white");
  const [subtitlePreferencesLoaded, setSubtitlePreferencesLoaded] =
    useState(false);

  // Audio lyrics state
  const [lyricsState, setLyricsState] = useState<{
    filePath: string;
    content: string | null;
  } | null>(null);
  const [showLyrics, setShowLyrics] = useState(false);
  const canHaveLyrics = Boolean(
    api.getPlayerLyrics && media?.exists && media.mode === "audio",
  );
  const audioLyrics =
    canHaveLyrics && lyricsState && lyricsState.filePath === media?.filePath
      ? lyricsState.content
      : null;

  // Playlist state
  const [playlists, setPlaylists] = useState<PlayerMediaPlaylist[]>([]);
  const [activePlaylist, setActivePlaylist] =
    useState<PlayerMediaPlaylist | null>(null);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [loopMode, setLoopMode] = useState<PlaylistLoopMode>("none");
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const activePlaylistRef = useRef<PlayerMediaPlaylist | null>(null);

  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const controlsBarRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const seekFeedbackTimerRef = useRef<number | null>(null);
  const clickTimeoutRef = useRef<number | null>(null);
  const isHoveringControlsRef = useRef(false);
  const lastSubtitleIdRef = useRef<string | null>(null);
  const seekPreviewVideoRef = useRef<HTMLVideoElement | null>(null);
  const seekPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const subtitleRequestIdRef = useRef(0);
  const lastTaskbarProgressRef = useRef<{
    progress: number;
    mode: TaskbarProgressMode;
  } | null>(null);
  const lastTaskbarPlaybackRef = useRef<TaskbarPlaybackState | null>(null);
  const taskbarHandlersRef = useRef<{
    play: () => void;
    pause: () => void;
    togglePlayPause: () => void;
    playPrevious: () => void;
    playNext: () => void;
  }>({
    play: () => undefined,
    pause: () => undefined,
    togglePlayPause: () => undefined,
    playPrevious: () => undefined,
    playNext: () => undefined,
  });

  const formattedAppTitle = `${appTitle}${isDev ? " [DEV]" : ""}`;
  const fallbackPlayerTitle =
    defaultPlayerTitle ?? `${formattedAppTitle} Player`;

  useEffect(() => {
    activePlaylistRef.current = activePlaylist;
  }, [activePlaylist]);

  useEffect(() => {
    const setTaskbarProgress = api.setTaskbarProgress;
    if (!setTaskbarProgress) return;

    let progress = -1;
    let mode: TaskbarProgressMode = "none";

    if (playbackError) {
      progress = 1;
      mode = "error";
    } else if (media && Number.isFinite(duration) && duration > 0) {
      const ratio = Math.min(1, Math.max(0, currentTime / duration));
      progress = Math.round(ratio * 200) / 200;
      mode = isPlaying ? "normal" : "paused";
    }

    const prev = lastTaskbarProgressRef.current;
    if (prev && prev.progress === progress && prev.mode === mode) {
      return;
    }

    lastTaskbarProgressRef.current = { progress, mode };
    void setTaskbarProgress(progress, mode);
  }, [
    api.setTaskbarProgress,
    media,
    playbackError,
    duration,
    currentTime,
    isPlaying,
  ]);

  useEffect(() => {
    const setTaskbarProgress = api.setTaskbarProgress;
    return () => {
      if (setTaskbarProgress) {
        void setTaskbarProgress(-1, "none");
      }
    };
  }, [api.setTaskbarProgress]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const mediaSession = navigator.mediaSession;

    if (!media) {
      mediaSession.metadata = null;
      mediaSession.playbackState = "none";
      return;
    }

    const artwork: MediaImage[] = audioCardThumbnail
      ? [{ src: audioCardThumbnail }]
      : [];

    mediaSession.metadata = new MediaMetadata({
      title: media.title || fallbackPlayerTitle,
      artist: media.uploader ?? "",
      artwork,
    });
  }, [media, audioCardThumbnail, fallbackPlayerTitle]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.playbackState = media
      ? isPlaying
        ? "playing"
        : "paused"
      : "none";
  }, [media, isPlaying]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const mediaSession = navigator.mediaSession;
    const actions: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ["play", () => taskbarHandlersRef.current.play()],
      ["pause", () => taskbarHandlersRef.current.pause()],
      ["previoustrack", () => taskbarHandlersRef.current.playPrevious()],
      ["nexttrack", () => taskbarHandlersRef.current.playNext()],
    ];

    for (const [action, handler] of actions) {
      try {
        mediaSession.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported Media Session actions.
      }
    }

    return () => {
      for (const [action] of actions) {
        try {
          mediaSession.setActionHandler(action, null);
        } catch {
          // Ignore unsupported Media Session actions.
        }
      }
      mediaSession.metadata = null;
      mediaSession.playbackState = "none";
    };
  }, []);

  useEffect(() => {
    const getPlayerLyrics = api.getPlayerLyrics;
    if (!getPlayerLyrics || !media || !media.exists || media.mode !== "audio") {
      return;
    }

    const filePath = media.filePath;
    let cancelled = false;
    void getPlayerLyrics(filePath)
      .then((content) => {
        if (cancelled) return;
        setLyricsState({
          filePath,
          content: content && content.trim().length > 0 ? content : null,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setLyricsState({ filePath, content: null });
      });

    return () => {
      cancelled = true;
    };
  }, [api.getPlayerLyrics, media]);

  const loadSubtitlesForMedia = useCallback(
    async (nextMedia: PlayerMediaState | null) => {
      const requestId = ++subtitleRequestIdRef.current;
      setSubtitles([]);
      setActiveSubtitleId(null);
      lastSubtitleIdRef.current = null;

      if (!nextMedia || !nextMedia.exists || nextMedia.mode === "audio") {
        setSubtitlesLoading(false);
        return;
      }

      setSubtitlesLoading(true);
      try {
        const tracks = await api.getPlayerSubtitles(nextMedia.filePath);
        if (subtitleRequestIdRef.current !== requestId) return;
        setSubtitles(tracks);
        const firstTrack = tracks[0];
        if (firstTrack) {
          lastSubtitleIdRef.current = firstTrack.id;
          setActiveSubtitleId(firstTrack.id);
        }
      } catch {
        if (subtitleRequestIdRef.current !== requestId) return;
        setSubtitles([]);
      } finally {
        if (subtitleRequestIdRef.current === requestId) {
          setSubtitlesLoading(false);
        }
      }
    },
    [api],
  );

  const resetPlaybackState = useCallback(() => {
    setPlaybackError(null);
    setIsPlaying(false);
    setIsBuffering(false);
    setCurrentTime(0);
    setDuration(0);
    setTranscodeStartOffset(0);
    setBufferedEnd(0);
    setActiveMenu(null);
  }, []);

  useEffect(() => {
    const syncPlaylistForMedia = async (nextMedia: PlayerMediaState | null) => {
      if (!nextMedia) return;
      const current = activePlaylistRef.current;
      const nextNorm = normalizeMediaPathForCompare(nextMedia.filePath);
      if (
        current?.medias.some(
          (item) => normalizeMediaPathForCompare(item.filepath) === nextNorm,
        )
      ) {
        return;
      }
      const matched = await api.getPlayerMediaPlaylist(nextMedia.filePath);
      if (matched) {
        setActivePlaylist(matched);
      }
    };

    const init = async () => {
      const [initialMedia, settings, windowState, savedPlaylists] =
        await Promise.all([
          api.getPlayerMedia(),
          api.getSettings(),
          api.getWindowState(),
          api.getPlayerPlaylists(),
        ]);

      setMedia(initialMedia);
      if (initialMedia?.transcoded && initialMedia.duration) {
        setDuration(initialMedia.duration);
      }
      setPlaylists(savedPlaylists);
      setTheme(settings.theme);
      setPlayerTitleBarStyle(settings.playerTitleBarStyle ?? "overlay");
      setSubtitleFontSize(settings.subtitleFontSize);
      setSubtitleBackgroundEnabled(settings.subtitleBackgroundEnabled);
      setSubtitleColor(settings.subtitleColor);
      setVolume(Math.min(1, Math.max(0, settings.volume)));
      setSubtitlePreferencesLoaded(true);
      applyThemeMode(settings.theme);
      setPlatform(windowState.platform);
      setIsMaximized(windowState.isMaximized);
      setIsWindowFullScreen(windowState.isFullScreen);
      document.title = initialMedia?.title
        ? `${initialMedia.title} — ${formattedAppTitle}`
        : fallbackPlayerTitle;
      void loadSubtitlesForMedia(initialMedia);
      void syncPlaylistForMedia(initialMedia);
    };

    void init();

    const unsubscribeMedia = api.onPlayerMediaChanged((nextMedia) => {
      resetPlaybackState();
      setMedia(nextMedia);
      if (nextMedia.transcoded && nextMedia.duration) {
        setDuration(nextMedia.duration);
      }
      document.title = nextMedia.title
        ? `${nextMedia.title} — ${formattedAppTitle}`
        : fallbackPlayerTitle;
      void loadSubtitlesForMedia(nextMedia);
      void syncPlaylistForMedia(nextMedia);
    });

    const unsubscribePlaylists = api.onPlayerPlaylistsUpdated(
      (nextPlaylists) => {
        setPlaylists(nextPlaylists);
        setActivePlaylist((prev) => {
          if (!prev) return prev;
          const updated = nextPlaylists.find((item) => item.id === prev.id);
          return updated ?? prev;
        });
      },
    );

    const unsubscribeSettings = api.onSettingsChanged((nextSettings) => {
      setTheme(nextSettings.theme);
      setPlayerTitleBarStyle(nextSettings.playerTitleBarStyle ?? "overlay");
      setSubtitleFontSize(nextSettings.subtitleFontSize);
      setSubtitleBackgroundEnabled(nextSettings.subtitleBackgroundEnabled);
      setSubtitleColor(nextSettings.subtitleColor);
      setVolume(Math.min(1, Math.max(0, nextSettings.volume)));
      applyThemeMode(nextSettings.theme);
    });

    const unsubscribeWindowState = api.onWindowStateChange((state) => {
      setIsMaximized(state.isMaximized);
      setIsWindowFullScreen(state.isFullScreen);
      if (state.isMoving !== undefined) {
        setIsWindowMoving(state.isMoving);
        if (state.isMoving) {
          setControlsVisible(true);
        }
      }
    });

    return () => {
      unsubscribeMedia();
      unsubscribePlaylists();
      unsubscribeSettings();
      unsubscribeWindowState();
    };
  }, [
    api,
    fallbackPlayerTitle,
    formattedAppTitle,
    loadSubtitlesForMedia,
    resetPlaybackState,
  ]);

  useEffect(() => {
    if (!subtitlePreferencesLoaded) return;
    const timeout = window.setTimeout(() => {
      void api
        .updateSettings({
          subtitleFontSize,
          subtitleBackgroundEnabled,
          subtitleColor,
          volume,
        })
        .catch(() => undefined);
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [
    api,
    subtitleBackgroundEnabled,
    subtitleColor,
    subtitleFontSize,
    subtitlePreferencesLoaded,
    volume,
  ]);

  useEffect(() => {
    if (theme !== "system") return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyThemeMode("system");
    mediaQuery.addEventListener("change", onChange);
    return () => mediaQuery.removeEventListener("change", onChange);
  }, [theme]);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;
    el.volume = volume;
    el.muted = isMuted;
    el.playbackRate = playbackRate;
  }, [volume, isMuted, playbackRate]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsPlayerFullscreen(
        document.fullscreenElement === playerContainerRef.current,
      );
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, []);

  const bumpControlsVisibility = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (
      isPlaying &&
      activeMenu === null &&
      !isHoveringControlsRef.current &&
      !isDraggingSeek &&
      !isWindowMoving
    ) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 2400);
    }
  }, [activeMenu, isDraggingSeek, isPlaying, isWindowMoving]);

  useEffect(() => {
    if (
      !isPlaying ||
      activeMenu !== null ||
      isHoveringControlsRef.current ||
      isDraggingSeek ||
      isWindowMoving
    ) {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      return;
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 2400);
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [activeMenu, isDraggingSeek, isPlaying, isWindowMoving]);

  useEffect(() => {
    if (activeMenu === null) return;
    const handlePointerDown = (event: globalThis.PointerEvent) => {
      if (
        controlsBarRef.current &&
        !controlsBarRef.current.contains(event.target as Node)
      ) {
        setActiveMenu(null);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [activeMenu]);

  const activeSubtitleTrack = useMemo(
    () => subtitles.find((t) => t.id === activeSubtitleId) ?? null,
    [activeSubtitleId, subtitles],
  );

  useEffect(() => {
    if (!media || media.mode === "audio" || !media.exists) return;

    const video = document.createElement("video");
    video.muted = true;
    video.preload = "metadata";
    // Transcoded playback is a live FFmpeg stream and cannot seek backwards.
    // The same protocol URL without the flag serves the original file with ranges.
    video.src = media.transcoded
      ? `${MEDIA_PROTOCOL}://local/media?path=${encodeURIComponent(media.filePath)}`
      : media.mediaUrl;
    const captureFrame = () => {
      const canvas = seekPreviewCanvasRef.current;
      if (!canvas || video.videoWidth === 0 || video.videoHeight === 0) return;
      const scale = Math.min(1, 240 / video.videoWidth);
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const context = canvas.getContext("2d");
      if (!context) return;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      try {
        setSeekPreview({
          mediaUrl: media.mediaUrl,
          thumbnail: canvas.toDataURL("image/jpeg", 0.78),
          ready: true,
        });
      } catch {
        setSeekPreview({
          mediaUrl: media.mediaUrl,
          thumbnail: null,
          ready: true,
        });
      }
    };
    video.addEventListener("seeked", captureFrame);
    video.addEventListener("loadeddata", captureFrame, { once: true });
    const handleMetadata = () =>
      setSeekPreview((current) => ({
        mediaUrl: media.mediaUrl,
        thumbnail:
          current?.mediaUrl === media.mediaUrl ? current.thumbnail : null,
        ready: true,
      }));
    video.addEventListener("loadedmetadata", handleMetadata, { once: true });
    seekPreviewVideoRef.current = video;
    return () => {
      video.pause();
      video.removeEventListener("seeked", captureFrame);
      video.removeEventListener("loadedmetadata", handleMetadata);
      video.removeAttribute("src");
      video.load();
      seekPreviewVideoRef.current = null;
    };
  }, [media]);

  useEffect(() => {
    if (!hoverSeek || duration <= 0 || !seekPreviewReady) return;
    const video = seekPreviewVideoRef.current;
    if (!video || video.readyState < HTMLMediaElement.HAVE_METADATA) return;
    const frameTime = Math.min(
      Math.max(hoverSeek.time, 0),
      Math.max(0, duration - 0.1),
    );
    if (Math.abs(video.currentTime - frameTime) < 0.15) return;
    video.currentTime = frameTime;
  }, [duration, hoverSeek, seekPreviewReady]);

  const handlePgsSubtitleError = useCallback(() => {
    setPlaybackError("Could not load this PGS subtitle track.");
  }, []);

  const playMedia = useCallback(() => {
    const el = mediaRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => {});
    }
    bumpControlsVisibility();
  }, [bumpControlsVisibility]);

  const pauseMedia = useCallback(() => {
    const el = mediaRef.current;
    if (!el) return;
    if (!el.paused) {
      el.pause();
    }
    bumpControlsVisibility();
  }, [bumpControlsVisibility]);

  const togglePlayPause = useCallback(() => {
    const el = mediaRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
    bumpControlsVisibility();
  }, [bumpControlsVisibility]);

  const activeVideoSrc = useMemo(() => {
    if (!media) return "";
    if (!media.transcoded || transcodeStartOffset <= 0) {
      return media.mediaUrl;
    }
    return `${media.mediaUrl}&start=${transcodeStartOffset.toFixed(3)}`;
  }, [media, transcodeStartOffset]);

  const seekToTime = useCallback(
    (rawTime: number) => {
      const maxTime =
        media?.transcoded && media.duration
          ? media.duration
          : Number.isFinite(mediaRef.current?.duration)
            ? (mediaRef.current?.duration ?? duration)
            : duration;
      const next = Math.min(Math.max(0, rawTime), maxTime);
      if (media?.transcoded) {
        setIsBuffering(true);
        setCurrentTime(next);
        setBufferedEnd(next);
        setTranscodeStartOffset(next);
        return;
      }
      if (mediaRef.current) {
        mediaRef.current.currentTime = next;
        setCurrentTime(next);
      }
    },
    [duration, media],
  );

  useEffect(() => {
    return () => {
      if (seekFeedbackTimerRef.current !== null) {
        window.clearTimeout(seekFeedbackTimerRef.current);
      }
    };
  }, []);

  const triggerSeekFeedback = useCallback((deltaSeconds: number) => {
    if (deltaSeconds === 0) return;

    if (seekFeedbackTimerRef.current !== null) {
      window.clearTimeout(seekFeedbackTimerRef.current);
    }

    const amount = Math.abs(deltaSeconds);
    if (deltaSeconds < 0) {
      setIsForward(false);
      setForwardTime(0);
      setIsBackward(true);
      setBackwardTime((prev) => prev + amount);
    } else {
      setIsBackward(false);
      setBackwardTime(0);
      setIsForward(true);
      setForwardTime((prev) => prev + amount);
    }

    seekFeedbackTimerRef.current = window.setTimeout(() => {
      setIsBackward(false);
      setBackwardTime(0);
      setIsForward(false);
      setForwardTime(0);
      seekFeedbackTimerRef.current = null;
    }, 650);
  }, []);

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      seekToTime(currentTime + deltaSeconds);
      triggerSeekFeedback(deltaSeconds);
      bumpControlsVisibility();
    },
    [bumpControlsVisibility, currentTime, seekToTime, triggerSeekFeedback],
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (!next && volume === 0) {
        setVolume(0.5);
      }
      return next;
    });
    bumpControlsVisibility();
  }, [bumpControlsVisibility, volume]);

  const toggleFullscreen = useCallback(() => {
    const container = playerContainerRef.current;
    if (!container) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void container.requestFullscreen().catch(() => {});
    }
    bumpControlsVisibility();
  }, [bumpControlsVisibility]);

  const togglePictureInPicture = useCallback(() => {
    const el = mediaRef.current;
    if (!(el instanceof HTMLVideoElement)) return;
    if (document.pictureInPictureElement) {
      setIsPictureInPicture(false);
      void document.exitPictureInPicture().catch(() => {});
    } else if (document.pictureInPictureEnabled) {
      const activeTrack = Array.from(el.textTracks).find(
        (candidate) =>
          candidate.label === activeSubtitleTrack?.label &&
          candidate.language === activeSubtitleTrack?.language,
      );
      for (const track of Array.from(el.textTracks)) {
        track.mode = track === activeTrack ? "showing" : "disabled";
      }
      setIsPictureInPicture(true);
      void el.requestPictureInPicture().catch(() => {
        setIsPictureInPicture(false);
      });
    }
  }, [activeSubtitleTrack]);

  const selectSubtitleTrack = useCallback((trackId: string | null) => {
    if (trackId !== null) {
      lastSubtitleIdRef.current = trackId;
    }
    setActiveSubtitleId(trackId);
  }, []);

  const toggleSubtitlesEnabled = useCallback(() => {
    if (activeSubtitleId !== null) {
      lastSubtitleIdRef.current = activeSubtitleId;
      setActiveSubtitleId(null);
      return;
    }
    const fallbackId =
      lastSubtitleIdRef.current &&
      subtitles.some((t) => t.id === lastSubtitleIdRef.current)
        ? lastSubtitleIdRef.current
        : (subtitles[0]?.id ?? null);
    if (fallbackId) {
      lastSubtitleIdRef.current = fallbackId;
      setActiveSubtitleId(fallbackId);
    }
  }, [activeSubtitleId, subtitles]);

  const handleLoadExternalSubtitle = useCallback(async () => {
    const picked = await api.pickPlayerSubtitle();
    if (!picked) return;
    setSubtitles((prev) => {
      if (prev.some((item) => item.id === picked.id)) {
        return prev;
      }
      return [...prev, picked];
    });
    lastSubtitleIdRef.current = picked.id;
    setActiveSubtitleId(picked.id);
    setActiveMenu(null);
  }, [api]);

  const handleOpenMedia = useCallback(async () => {
    const filePath = await api.pickPlayerMedia();
    if (filePath) {
      await api.runPlayer(filePath);
    }
  }, [api]);

  const currentPlaylistIndex = useMemo(() => {
    if (!media || !activePlaylist) return -1;
    const currentNorm = normalizeMediaPathForCompare(media.filePath);
    return activePlaylist.medias.findIndex(
      (item) => normalizeMediaPathForCompare(item.filepath) === currentNorm,
    );
  }, [activePlaylist, media]);

  const hasPreviousTrack = useMemo(() => {
    if (!activePlaylist || activePlaylist.medias.length === 0) return false;
    if (loopMode === "all") return activePlaylist.medias.length > 1;
    return currentPlaylistIndex > 0;
  }, [activePlaylist, currentPlaylistIndex, loopMode]);

  const handleOpenStudio = useCallback(async () => {
    await api.openStudio();
  }, [api]);

  const hasNextTrack = useMemo(() => {
    if (!activePlaylist || activePlaylist.medias.length === 0) return false;
    if (loopMode === "all" || shuffleEnabled)
      return activePlaylist.medias.length > 1;
    return currentPlaylistIndex >= 0
      ? currentPlaylistIndex < activePlaylist.medias.length - 1
      : activePlaylist.medias.length > 0;
  }, [activePlaylist, currentPlaylistIndex, loopMode, shuffleEnabled]);

  const playPlaylistItem = useCallback(
    (item: MediaPayload) => {
      void api.switchPlayerMedia({
        filePath: item.filepath,
        title: item.title,
        uploader: item.uploader ?? item.author,
        thumbnail: item.thumbnail,
        mode: item.mode,
      });
    },
    [api],
  );

  const playAdjacentTrack = useCallback(
    (direction: -1 | 1) => {
      if (!activePlaylist || activePlaylist.medias.length === 0) return;
      const items = activePlaylist.medias;
      if (direction === 1 && shuffleEnabled && items.length > 1) {
        const candidates = items.filter((_, i) => i !== currentPlaylistIndex);
        const nextItem =
          candidates[Math.floor(Math.random() * candidates.length)];
        if (nextItem) playPlaylistItem(nextItem);
        return;
      }

      const len = items.length;
      let nextIndex = currentPlaylistIndex + direction;
      if (currentPlaylistIndex < 0) {
        nextIndex = direction === 1 ? 0 : len - 1;
      } else if (nextIndex < 0 || nextIndex >= len) {
        if (loopMode !== "all") return;
        nextIndex = (nextIndex + len) % len;
      }
      const nextItem = items[nextIndex];
      if (nextItem) playPlaylistItem(nextItem);
    },
    [
      activePlaylist,
      currentPlaylistIndex,
      loopMode,
      playPlaylistItem,
      shuffleEnabled,
    ],
  );

  const handleMediaEnded = useCallback(() => {
    if (loopMode === "one") {
      if (media?.transcoded) {
        seekToTime(0);
        return;
      }
      if (mediaRef.current) {
        mediaRef.current.currentTime = 0;
        void mediaRef.current.play();
        return;
      }
    }
    if (hasNextTrack) {
      playAdjacentTrack(1);
      return;
    }
    setIsPlaying(false);
  }, [
    hasNextTrack,
    loopMode,
    media?.transcoded,
    playAdjacentTrack,
    seekToTime,
  ]);

  const persistIfSaved = useCallback(
    async (nextPlaylist: PlayerMediaPlaylist) => {
      setActivePlaylist(nextPlaylist);
      if (playlists.some((p) => p.id === nextPlaylist.id)) {
        await api.savePlayerMediaPlaylist(nextPlaylist);
      }
    },
    [api, playlists],
  );

  const handleAddFilesToPlaylist = useCallback(async () => {
    const picked = await api.pickPlayerPlaylistMedia();
    if (picked.length === 0) return;

    const baseList = activePlaylist?.medias ?? [];
    const existingNorms = new Set(
      baseList.map((item) => normalizeMediaPathForCompare(item.filepath)),
    );
    const additions = picked.filter((item) => {
      const norm = normalizeMediaPathForCompare(item.filepath);
      if (existingNorms.has(norm)) return false;
      existingNorms.add(norm);
      return true;
    });

    let seeded = [...baseList];
    if (!activePlaylist && media) {
      const currentNorm = normalizeMediaPathForCompare(media.filePath);
      if (!existingNorms.has(currentNorm)) {
        seeded.push({
          filepath: media.filePath,
          title: media.title,
          uploader: media.uploader ?? undefined,
          thumbnail: media.thumbnail,
          mode: media.mode,
        });
      }
    }
    seeded = [...seeded, ...additions];

    const nextPlaylist: PlayerMediaPlaylist = activePlaylist
      ? { ...activePlaylist, medias: seeded }
      : { id: "session-queue", label: "Queue", src: "session", medias: seeded };

    await persistIfSaved(nextPlaylist);
    if (!media && seeded[0]) {
      playPlaylistItem(seeded[0]);
    }
  }, [activePlaylist, api, media, persistIfSaved, playPlaylistItem]);

  const handleAddCurrentMediaToPlaylist = useCallback(
    async (id?: string | null) => {
      if (!media) return;
      const currentItem: MediaPayload = {
        filepath: media.filePath,
        title: media.title,
        uploader: media.uploader ?? undefined,
        thumbnail: media.thumbnail,
        mode: media.mode,
      };

      if (!id) {
        console.log(activePlaylist);
        const baseList = activePlaylist?.medias ?? [];
        const norm = normalizeMediaPathForCompare(media.filePath);
        if (
          baseList.some(
            (item) => normalizeMediaPathForCompare(item.filepath) === norm,
          )
        )
          return;

        const nextPlaylist: PlayerMediaPlaylist = activePlaylist
          ? { ...activePlaylist, medias: [...baseList, currentItem] }
          : {
              id: "session-queue",
              label: "Queue",
              src: "session",
              medias: [currentItem],
            };
        await persistIfSaved(nextPlaylist);
      } else {
        const playlistToAdd = playlists.find((p) => p.id === id);
        if (!playlistToAdd) return;

        const baseList = playlistToAdd?.medias ?? [];
        const norm = normalizeMediaPathForCompare(media.filePath);

        if (
          baseList.some(
            (item) => normalizeMediaPathForCompare(item.filepath) === norm,
          )
        )
          return;

        const nextPlaylist: PlayerMediaPlaylist = playlistToAdd && {
          ...playlistToAdd,
          medias: [...baseList, currentItem],
        };

        console.log(nextPlaylist);
        await persistIfSaved(nextPlaylist);
      }
    },
    [activePlaylist, media, persistIfSaved, playlists],
  );

  const handleRemoveTrackFromPlaylist = useCallback(
    async (filepath: string) => {
      if (!activePlaylist) return;
      const targetNorm = normalizeMediaPathForCompare(filepath);
      const nextMedias = activePlaylist.medias.filter(
        (item) => normalizeMediaPathForCompare(item.filepath) !== targetNorm,
      );
      await persistIfSaved({ ...activePlaylist, medias: nextMedias });
    },
    [activePlaylist, persistIfSaved],
  );

  const handleMoveTrackInPlaylist = useCallback(
    async (index: number, direction: -1 | 1) => {
      if (!activePlaylist) return;
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= activePlaylist.medias.length)
        return;
      const nextMedias = [...activePlaylist.medias];
      const [moved] = nextMedias.splice(index, 1);
      if (!moved) return;
      nextMedias.splice(targetIndex, 0, moved);
      await persistIfSaved({ ...activePlaylist, medias: nextMedias });
    },
    [activePlaylist, persistIfSaved],
  );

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
                  mode: media.mode,
                },
              ]
            : [];
      const created = await api.savePlayerMediaPlaylist({
        id: crypto.randomUUID(),
        label,
        src: "custom",
        medias,
      });
      setActivePlaylist(created);
    },
    [activePlaylist, api, media],
  );

  const handleDeletePlaylist = useCallback(
    async (id: string) => {
      await api.deletePlayerMediaPlaylist(id);
      if (activePlaylist?.id === id) {
        setActivePlaylist(null);
      }
    },
    [activePlaylist?.id, api],
  );

  const handleCycleLoopMode = useCallback(() => {
    setLoopMode((mode) =>
      mode === "none" ? "all" : mode === "all" ? "one" : "none",
    );
  }, []);

  const computeSeekPosition = useCallback(
    (clientX: number) => {
      const bar = progressBarRef.current;
      if (!bar || duration <= 0) return { time: 0, percent: 0 };
      const rect = bar.getBoundingClientRect();
      const ratio =
        rect.width > 0
          ? Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1)
          : 0;
      return {
        time: ratio * duration,
        percent: ratio * 100,
      };
    },
    [duration],
  );

  const handleSeekPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { time } = computeSeekPosition(event.clientX);
    setIsDraggingSeek(true);
    setSeekPreviewTime(time);
  };

  const handleSeekPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pos = computeSeekPosition(event.clientX);
    setHoverSeek(pos);
    if (isDraggingSeek) {
      setSeekPreviewTime(pos.time);
    }
  };

  const handleSeekPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSeek) return;
    const { time } = computeSeekPosition(event.clientX);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setIsDraggingSeek(false);
    setSeekPreviewTime(null);
    seekToTime(time);
  };

  const handleVideoSurfaceClick = () => {
    if (activeMenu !== null) {
      setActiveMenu(null);
      return;
    }
    if (clickTimeoutRef.current !== null) {
      window.clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
    }
    clickTimeoutRef.current = window.setTimeout(() => {
      clickTimeoutRef.current = null;
      togglePlayPause();
    }, 170);
  };

  const handleVideoSurfaceDoubleClick = () => {
    if (clickTimeoutRef.current !== null) {
      window.clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
    }
    toggleFullscreen();
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (activeMenu !== null) {
          setActiveMenu(null);
        } else if (document.fullscreenElement) {
          void document.exitFullscreen();
        }
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      const lower = event.key.toLowerCase();

      if (event.key === " " || lower === "k") {
        if (target instanceof HTMLButtonElement && event.key === " ") return;
        event.preventDefault();
        togglePlayPause();
      } else if (lower === "m") {
        toggleMute();
      } else if (lower === "c") {
        toggleSubtitlesEnabled();
        bumpControlsVisibility();
      } else if (event.key === "-" || event.key === "_") {
        setSubtitleFontSize((size) => Math.max(12, size - 2));
      } else if (event.key === "+" || event.key === "=") {
        setSubtitleFontSize((size) => Math.min(22, size + 2));
      } else if (lower === "f" && media?.mode !== "audio") {
        toggleFullscreen();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        seekBy(-5);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        seekBy(5);
      } else if (lower === "j") {
        seekBy(-10);
      } else if (lower === "l") {
        seekBy(10);
      } else if (lower === "n" && hasNextTrack) {
        playAdjacentTrack(1);
        bumpControlsVisibility();
      } else if (lower === "p" && hasPreviousTrack) {
        playAdjacentTrack(-1);
        bumpControlsVisibility();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setIsMuted(false);
        setVolume((v) => Math.min(1, Number((v + 0.05).toFixed(2))));
        bumpControlsVisibility();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setVolume((v) => Math.max(0, Number((v - 0.05).toFixed(2))));
        bumpControlsVisibility();
      } else if (
        media &&
        /^[0-9]$/.test(event.key) &&
        Number.isFinite(duration) &&
        duration > 0
      ) {
        const seekToPercentage = duration * (Number(event.key) * 0.1);
        seekToTime(seekToPercentage);
        bumpControlsVisibility();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    activeMenu,
    api,
    bumpControlsVisibility,
    duration,
    hasNextTrack,
    hasPreviousTrack,
    media,
    playAdjacentTrack,
    seekBy,
    seekToTime,
    toggleFullscreen,
    toggleMute,
    togglePlayPause,
    toggleSubtitlesEnabled,
  ]);

  const isMac = platform === "darwin";
  const isAudio = media?.mode === "audio" || musicOnly;
  const hasError = media ? !media.exists || playbackError !== null : false;
  const hasPlayableMedia = Boolean(media && !hasError);

  useEffect(() => {
    taskbarHandlersRef.current = {
      play: playMedia,
      pause: pauseMedia,
      togglePlayPause,
      playPrevious: () => {
        if (hasPreviousTrack) {
          playAdjacentTrack(-1);
        }
      },
      playNext: () => {
        if (hasNextTrack) {
          playAdjacentTrack(1);
        }
      },
    };
  }, [
    hasNextTrack,
    hasPreviousTrack,
    pauseMedia,
    playAdjacentTrack,
    playMedia,
    togglePlayPause,
  ]);

  useEffect(() => {
    const onTaskbarMediaControl = api.onTaskbarMediaControl;
    if (!onTaskbarMediaControl) return;
    return onTaskbarMediaControl((action) => {
      if (action === "toggle-play") {
        taskbarHandlersRef.current.togglePlayPause();
      } else if (action === "previous") {
        taskbarHandlersRef.current.playPrevious();
      } else if (action === "next") {
        taskbarHandlersRef.current.playNext();
      }
    });
  }, [api.onTaskbarMediaControl]);

  useEffect(() => {
    const setTaskbarPlaybackState = api.setTaskbarPlaybackState;
    if (!setTaskbarPlaybackState) return;

    const nextState: TaskbarPlaybackState = {
      hasMedia: hasPlayableMedia,
      isPlaying,
      hasPrevious: hasPreviousTrack,
      hasNext: hasNextTrack,
    };

    const prev = lastTaskbarPlaybackRef.current;
    if (
      prev &&
      prev.hasMedia === nextState.hasMedia &&
      prev.isPlaying === nextState.isPlaying &&
      prev.hasPrevious === nextState.hasPrevious &&
      prev.hasNext === nextState.hasNext
    ) {
      return;
    }

    lastTaskbarPlaybackRef.current = nextState;
    void setTaskbarPlaybackState(nextState);
  }, [
    api.setTaskbarPlaybackState,
    hasNextTrack,
    hasPlayableMedia,
    hasPreviousTrack,
    isPlaying,
  ]);

  useEffect(() => {
    const setTaskbarPlaybackState = api.setTaskbarPlaybackState;
    return () => {
      if (setTaskbarPlaybackState) {
        void setTaskbarPlaybackState({
          hasMedia: false,
          isPlaying: false,
          hasPrevious: false,
          hasNext: false,
        });
      }
    };
  }, [api.setTaskbarPlaybackState]);
  const displayedTime =
    isDraggingSeek && seekPreviewTime !== null ? seekPreviewTime : currentTime;
  const progressPercent =
    duration > 0 ? Math.min(100, (displayedTime / duration) * 100) : 0;
  const bufferedPercent =
    duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;
  const effectiveVolume = isMuted ? 0 : volume;
  const showHud =
    controlsVisible || !isPlaying || activeMenu !== null || isWindowMoving;
  const overlayTitleBar =
    playerTitleBarStyle === "overlay" &&
    Boolean(media && !isAudio && !hasError);

  const handleSetTitleBarOverlay = useCallback(
    (options: { color?: string; symbolColor?: string }) => {
      void api.setTitleBarOverlay?.(options);
    },
    [api],
  );

  const renderTitleBar = (overlay: boolean) => (
    <PlayerTitleBar
      media={media}
      defaultTitle={fallbackPlayerTitle}
      isMac={isMac}
      isWindowFullScreen={isWindowFullScreen}
      isMaximized={isMaximized}
      overlay={overlay}
      visible={!overlay || showHud}
      reserveWindowControlsSpace={!isMac && !(overlay && playlistOpen)}
      onMouseEnter={
        overlay
          ? () => {
              isHoveringControlsRef.current = true;
              setControlsVisible(true);
            }
          : undefined
      }
      onMouseLeave={
        overlay
          ? () => {
              isHoveringControlsRef.current = false;
              bumpControlsVisibility();
            }
          : undefined
      }
      onSetTitleBarOverlay={
        api.setTitleBarOverlay ? handleSetTitleBarOverlay : undefined
      }
      onOpenMedia={() => void handleOpenMedia()}
      onOpenStudio={() => void handleOpenStudio()}
      onShowInFolder={(filePath) => void api.showInFolder(filePath)}
      onOpenExternal={(filePath) => void api.openPath(filePath)}
      onMinimize={() => void api.minimizeWindow()}
      onToggleMaximize={() => void api.toggleMaximizeWindow()}
      onClose={() => void api.closeWindow()}
    />
  );

  const toggleMenu = useCallback((menu: Exclude<ControlMenu, null>) => {
    setActiveMenu((current) => (current === menu ? null : menu));
  }, []);

  const handleVolumeChange = useCallback((nextVol: number) => {
    setVolume(nextVol);
    setIsMuted(nextVol === 0);
  }, []);

  const handleSelectPlaylist = useCallback(
    (playlist: PlayerMediaPlaylist | null) => {
      setActivePlaylist(playlist);
      if (playlist?.medias[0]) {
        playPlaylistItem(playlist.medias[0]);
      }
    },
    [playPlaylistItem],
  );

  const handleSelectPlaybackRate = useCallback((rate: number) => {
    setPlaybackRate(rate);
    setActiveMenu(null);
  }, []);

  const renderSeekBar = (compact: boolean) => (
    <PlayerSeekBar
      progressBarRef={progressBarRef}
      compact={compact}
      isAudio={isAudio}
      duration={duration}
      displayedTime={displayedTime}
      progressPercent={progressPercent}
      bufferedPercent={bufferedPercent}
      isDraggingSeek={isDraggingSeek}
      hoverSeek={hoverSeek}
      seekThumbnail={seekThumbnail}
      onPointerDown={handleSeekPointerDown}
      onPointerMove={handleSeekPointerMove}
      onPointerUp={handleSeekPointerUp}
      onPointerLeave={() => {
        if (!isDraggingSeek) setHoverSeek(null);
      }}
    />
  );

  return (
    <SidebarProvider
      open={playlistOpen}
      onOpenChange={setPlaylistOpen}
      disableShortcut
      style={{ "--sidebar-width": "24rem" } as CSSProperties}
    >
      <div className="bg-background text-foreground flex h-screen w-screen flex-col overflow-hidden select-none">
        <canvas
          ref={seekPreviewCanvasRef}
          className="hidden"
          aria-hidden="true"
        />

        {!overlayTitleBar && renderTitleBar(false)}

        <div
          ref={playerContainerRef}
          onMouseMove={bumpControlsVisibility}
          onMouseLeave={(event) => {
            if (isWindowMoving) return;
            // On Windows, entering an app-drag region triggers mouseleave inside the top bar bounds.
            if (
              overlayTitleBar &&
              !isPlayerFullscreen &&
              event.clientX > 0 &&
              event.clientX < window.innerWidth &&
              event.clientY > 0 &&
              event.clientY <= 36
            ) {
              return;
            }
            if (isPlaying && activeMenu === null && !isDraggingSeek) {
              setControlsVisible(false);
            }
          }}
          className={`relative flex min-h-0 flex-1 items-stretch overflow-hidden ${
            isAudio ? "bg-background" : "bg-black"
          } ${!isAudio && !showHud && !hasError ? "cursor-none" : ""}`}
        >
          <div className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden">
            {overlayTitleBar && !isPlayerFullscreen && renderTitleBar(true)}
            {!media ? (
              <PlayerEmptyState
                onOpenMedia={() => void handleOpenMedia()}
                playlists={playlists}
                onSelectPlaylist={handleSelectPlaylist}
              />
            ) : hasError ? (
              <PlayerErrorState
                media={media}
                playbackError={playbackError}
                onOpenExternal={(filePath) => void api.openPath(filePath)}
                onShowInFolder={(filePath) => void api.showInFolder(filePath)}
                onClose={() => void api.closeWindow()}
              />
            ) : media.mode === "audio" ? (
              <PlayerAudioView
                media={media}
                controlsBarRef={controlsBarRef}
                isPlaying={isPlaying}
                isBuffering={isBuffering}
                displayedTime={displayedTime}
                duration={duration}
                volume={volume}
                isMuted={isMuted}
                effectiveVolume={effectiveVolume}
                playbackRate={playbackRate}
                isDraggingSeek={isDraggingSeek}
                activeMenu={activeMenu}
                playlists={playlists}
                activePlaylist={activePlaylist}
                loopMode={loopMode}
                shuffleEnabled={shuffleEnabled}
                hasPreviousTrack={hasPreviousTrack}
                hasNextTrack={hasNextTrack}
                lyrics={audioLyrics}
                showLyrics={showLyrics}
                onToggleLyrics={() => setShowLyrics((prev) => !prev)}
                onSeekTo={seekToTime}
                seekBar={renderSeekBar(true)}
                onAudioElementChange={(node) => {
                  mediaRef.current = node;
                }}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onWaiting={() => setIsBuffering(true)}
                onPlaying={() => {
                  setIsBuffering(false);
                  setIsPlaying(true);
                }}
                onCanPlay={() => setIsBuffering(false)}
                onLoadedMetadata={setDuration}
                onTimeUpdate={setCurrentTime}
                onProgress={(end) => {
                  if (end !== null) setBufferedEnd(end);
                }}
                onEnded={handleMediaEnded}
                onError={() =>
                  setPlaybackError(
                    "The built-in player could not decode this audio format.",
                  )
                }
                onTogglePlayPause={togglePlayPause}
                onSeekBy={seekBy}
                onToggleMute={toggleMute}
                onVolumeChange={handleVolumeChange}
                onPlayAdjacentTrack={playAdjacentTrack}
                onSetActiveMenu={setActiveMenu}
                onToggleMenu={toggleMenu}
                onSelectPlaylist={handleSelectPlaylist}
                onPlayTrack={playPlaylistItem}
                onAddFiles={() => void handleAddFilesToPlaylist()}
                onAddCurrentMedia={() => void handleAddCurrentMediaToPlaylist()}
                onRemoveTrack={(filepath) =>
                  void handleRemoveTrackFromPlaylist(filepath)
                }
                onMoveTrack={(index, dir) =>
                  void handleMoveTrackInPlaylist(index, dir)
                }
                onCreatePlaylist={(label) => void handleCreatePlaylist(label)}
                onAddCurrentMediaToPlaylist={(id) =>
                  void handleAddCurrentMediaToPlaylist(id)
                }
                onDeletePlaylist={(id) => void handleDeletePlaylist(id)}
                onCycleLoopMode={handleCycleLoopMode}
                onToggleShuffle={() => setShuffleEnabled((prev) => !prev)}
                onSelectPlaybackRate={handleSelectPlaybackRate}
              />
            ) : (
              <>
                {musicOnly && (
                  <PlayerAudioView
                    media={
                      audioCardThumbnail &&
                      audioCardThumbnail !== media.thumbnail
                        ? { ...media, thumbnail: audioCardThumbnail }
                        : media
                    }
                    controlsBarRef={controlsBarRef}
                    isPlaying={isPlaying}
                    isBuffering={isBuffering}
                    displayedTime={displayedTime}
                    duration={duration}
                    volume={volume}
                    isMuted={isMuted}
                    effectiveVolume={effectiveVolume}
                    playbackRate={playbackRate}
                    isDraggingSeek={isDraggingSeek}
                    activeMenu={activeMenu}
                    playlists={playlists}
                    activePlaylist={activePlaylist}
                    loopMode={loopMode}
                    shuffleEnabled={shuffleEnabled}
                    hasPreviousTrack={hasPreviousTrack}
                    hasNextTrack={hasNextTrack}
                    lyrics={audioLyrics}
                    showLyrics={showLyrics}
                    onToggleLyrics={() => setShowLyrics((prev) => !prev)}
                    onSeekTo={seekToTime}
                    seekBar={renderSeekBar(true)}
                    renderMediaElement={false}
                    onToggleVideoMode={() => setMusicOnly(false)}
                    onAudioElementChange={() => undefined}
                    onPlay={() => undefined}
                    onPause={() => undefined}
                    onWaiting={() => undefined}
                    onPlaying={() => undefined}
                    onCanPlay={() => undefined}
                    onLoadedMetadata={() => undefined}
                    onTimeUpdate={() => undefined}
                    onProgress={() => undefined}
                    onEnded={() => undefined}
                    onError={() => undefined}
                    onTogglePlayPause={togglePlayPause}
                    onSeekBy={seekBy}
                    onToggleMute={toggleMute}
                    onVolumeChange={handleVolumeChange}
                    onPlayAdjacentTrack={playAdjacentTrack}
                    onSetActiveMenu={setActiveMenu}
                    onToggleMenu={toggleMenu}
                    onSelectPlaylist={handleSelectPlaylist}
                    onPlayTrack={playPlaylistItem}
                    onAddFiles={() => void handleAddFilesToPlaylist()}
                    onAddCurrentMedia={() =>
                      void handleAddCurrentMediaToPlaylist()
                    }
                    onRemoveTrack={(filepath) =>
                      void handleRemoveTrackFromPlaylist(filepath)
                    }
                    onMoveTrack={(index, dir) =>
                      void handleMoveTrackInPlaylist(index, dir)
                    }
                    onCreatePlaylist={(label) =>
                      void handleCreatePlaylist(label)
                    }
                    onAddCurrentMediaToPlaylist={(id) =>
                      void handleAddCurrentMediaToPlaylist(id)
                    }
                    onDeletePlaylist={(id) => void handleDeletePlaylist(id)}
                    onCycleLoopMode={handleCycleLoopMode}
                    onToggleShuffle={() => setShuffleEnabled((prev) => !prev)}
                    onSelectPlaybackRate={handleSelectPlaybackRate}
                  />
                )}
                <PlayerVideoView
                  media={media}
                  src={activeVideoSrc}
                  activeSubtitleTrack={activeSubtitleTrack}
                  isPictureInPicture={isPictureInPicture}
                  onPictureInPictureChange={setIsPictureInPicture}
                  volume={volume}
                  muted={isMuted}
                  playbackRate={playbackRate}
                  subtitleFontSize={subtitleFontSize}
                  subtitleBackgroundEnabled={subtitleBackgroundEnabled}
                  subtitleColor={subtitleColor}
                  subtitleControlsVisible={showHud}
                  isDraggingSeek={isDraggingSeek}
                  hidden={musicOnly}
                  getSubtitleContent={api.getPlayerSubtitleContent}
                  onElementChange={(element) => {
                    mediaRef.current = element;
                  }}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onWaiting={() => setIsBuffering(true)}
                  onSeeking={() => setIsBuffering(true)}
                  onSeeked={() => setIsBuffering(false)}
                  onPlaying={() => {
                    setIsBuffering(false);
                    setIsPlaying(true);
                  }}
                  onCanPlay={() => setIsBuffering(false)}
                  onLoadedMetadata={(video) => {
                    if (media.transcoded && media.duration) {
                      setDuration(media.duration);
                    } else if (Number.isFinite(video.duration)) {
                      setDuration(video.duration || 0);
                    }
                  }}
                  onTimeUpdate={(time) =>
                    setCurrentTime(
                      media.transcoded ? transcodeStartOffset + time : time,
                    )
                  }
                  onProgress={(end) => {
                    if (end !== null) {
                      setBufferedEnd(
                        media.transcoded ? transcodeStartOffset + end : end,
                      );
                    }
                  }}
                  onEnded={handleMediaEnded}
                  onError={() =>
                    setPlaybackError(
                      "The built-in player could not decode this video format or codec.",
                    )
                  }
                  onSubtitleError={handlePgsSubtitleError}
                />

                {!musicOnly && (
                  <PlayerVideoControls
                    media={media}
                    controlsBarRef={controlsBarRef}
                    isPlayerFullscreen={isPlayerFullscreen}
                    showHud={showHud}
                    isBuffering={isBuffering}
                    isPlaying={isPlaying}
                    isBackward={isBackward}
                    backwardTime={backwardTime}
                    isForward={isForward}
                    forwardTime={forwardTime}
                    displayedTime={displayedTime}
                    duration={duration}
                    isMuted={isMuted}
                    effectiveVolume={effectiveVolume}
                    playbackRate={playbackRate}
                    activeMenu={activeMenu}
                    playlists={playlists}
                    activePlaylist={activePlaylist}
                    loopMode={loopMode}
                    shuffleEnabled={shuffleEnabled}
                    hasPreviousTrack={hasPreviousTrack}
                    hasNextTrack={hasNextTrack}
                    subtitles={subtitles}
                    activeSubtitleTrack={activeSubtitleTrack}
                    activeSubtitleId={activeSubtitleId}
                    subtitlesLoading={subtitlesLoading}
                    subtitleBackgroundEnabled={subtitleBackgroundEnabled}
                    subtitleColor={subtitleColor}
                    seekBar={renderSeekBar(false)}
                    onSurfaceClick={handleVideoSurfaceClick}
                    onSurfaceDoubleClick={handleVideoSurfaceDoubleClick}
                    onToggleFullscreen={toggleFullscreen}
                    onTogglePlayPause={togglePlayPause}
                    onSeekBy={seekBy}
                    onToggleMute={toggleMute}
                    onVolumeChange={handleVolumeChange}
                    onPlayAdjacentTrack={playAdjacentTrack}
                    onControlsMouseEnter={() => {
                      isHoveringControlsRef.current = true;
                      setControlsVisible(true);
                    }}
                    onControlsMouseLeave={() => {
                      isHoveringControlsRef.current = false;
                      bumpControlsVisibility();
                    }}
                    onSetActiveMenu={setActiveMenu}
                    onToggleMenu={toggleMenu}
                    onSelectPlaylist={handleSelectPlaylist}
                    onPlayTrack={playPlaylistItem}
                    onAddFiles={() => void handleAddFilesToPlaylist()}
                    onAddCurrentMedia={() =>
                      void handleAddCurrentMediaToPlaylist()
                    }
                    onRemoveTrack={(filepath) =>
                      void handleRemoveTrackFromPlaylist(filepath)
                    }
                    onMoveTrack={(index, dir) =>
                      void handleMoveTrackInPlaylist(index, dir)
                    }
                    onCreatePlaylist={(label) =>
                      void handleCreatePlaylist(label)
                    }
                    onAddCurrentMediaToPlaylist={(id) =>
                      void handleAddCurrentMediaToPlaylist(id)
                    }
                    onDeletePlaylist={(id) => void handleDeletePlaylist(id)}
                    onCycleLoopMode={handleCycleLoopMode}
                    onToggleShuffle={() => setShuffleEnabled((prev) => !prev)}
                    onToggleSubtitles={toggleSubtitlesEnabled}
                    onSelectSubtitleTrack={selectSubtitleTrack}
                    onLoadExternalSubtitle={() =>
                      void handleLoadExternalSubtitle()
                    }
                    onSubtitleBackgroundEnabledChange={
                      setSubtitleBackgroundEnabled
                    }
                    onSubtitleColorChange={setSubtitleColor}
                    onSelectPlaybackRate={handleSelectPlaybackRate}
                    onTogglePictureInPicture={togglePictureInPicture}
                    musicOnly={musicOnly}
                    onToggleMusicOnly={() => setMusicOnly((prev) => !prev)}
                  />
                )}
              </>
            )}
          </div>
          <PlaylistSidebar
            activePlaylist={activePlaylist}
            currentMedia={media}
            isPlayerFullscreen={isPlayerFullscreen}
            overlayTitleBar={overlayTitleBar}
            showHud={showHud}
            onPlayTrack={playPlaylistItem}
          />
        </div>
      </div>
    </SidebarProvider>
  );
}
