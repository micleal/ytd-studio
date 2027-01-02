import type { ReactNode, RefObject } from "react";

import {
  Check,
  Clapperboard,
  Loader2,
  MicVocal,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";

import type {
  MediaPayload,
  PlayerMediaPlaylist,
  PlayerMediaState,
  PlaylistLoopMode,
} from "@ytd/shared";
import { PLAYBACK_RATES, formatPlayerTime } from "@ytd/shared";

import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";
import { PlayerLyricsView } from "./PlayerLyricsView";
import { PlaylistMenu } from "./PlaylistMenu";

interface PlayerAudioViewProps {
  media: PlayerMediaState;
  controlsBarRef: RefObject<HTMLDivElement | null>;
  isPlaying: boolean;
  isBuffering: boolean;
  displayedTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  effectiveVolume: number;
  playbackRate: number;
  isDraggingSeek: boolean;
  activeMenu: "subtitles" | "speed" | "playlist" | null;
  playlists: readonly PlayerMediaPlaylist[];
  activePlaylist: PlayerMediaPlaylist | null;
  loopMode: PlaylistLoopMode;
  shuffleEnabled: boolean;
  hasPreviousTrack: boolean;
  hasNextTrack: boolean;
  lyrics?: string | null;
  showLyrics?: boolean;
  onToggleLyrics?: () => void;
  onSeekTo?: (time: number) => void;
  seekBar: ReactNode;
  renderMediaElement?: boolean;
  onAudioElementChange: (element: HTMLAudioElement | null) => void;
  onPlay: () => void;
  onPause: () => void;
  onWaiting: () => void;
  onPlaying: () => void;
  onCanPlay: () => void;
  onLoadedMetadata: (duration: number) => void;
  onTimeUpdate: (time: number) => void;
  onProgress: (bufferedEnd: number | null) => void;
  onEnded: () => void;
  onError: () => void;
  onTogglePlayPause: () => void;
  onSeekBy: (delta: number) => void;
  onToggleMute: () => void;
  onVolumeChange: (volume: number) => void;
  onPlayAdjacentTrack: (direction: -1 | 1) => void;
  onSetActiveMenu: (menu: "subtitles" | "speed" | "playlist" | null) => void;
  onToggleMenu: (menu: "speed" | "playlist") => void;
  onSelectPlaylist: (playlist: PlayerMediaPlaylist | null) => void;
  onPlayTrack: (track: MediaPayload) => void;
  onAddFiles: () => void;
  onAddCurrentMedia: () => void;
  onRemoveTrack: (filepath: string) => void;
  onMoveTrack: (index: number, direction: -1 | 1) => void;
  onCreatePlaylist: (label: string) => void;
  onAddCurrentMediaToPlaylist: (id: string) => void;
  onDeletePlaylist: (id: string) => void;
  onCycleLoopMode: () => void;
  onToggleShuffle: () => void;
  onSelectPlaybackRate: (rate: number) => void;
  onToggleVideoMode?: () => void;
}

export function PlayerAudioView({
  media,
  controlsBarRef,
  isPlaying,
  isBuffering,
  displayedTime,
  duration,
  volume,
  isMuted,
  effectiveVolume,
  playbackRate,
  isDraggingSeek,
  activeMenu,
  playlists,
  activePlaylist,
  loopMode,
  shuffleEnabled,
  hasPreviousTrack,
  hasNextTrack,
  lyrics = null,
  showLyrics = false,
  onToggleLyrics,
  onSeekTo,
  seekBar,
  renderMediaElement = true,
  onAudioElementChange,
  onPlay,
  onPause,
  onWaiting,
  onPlaying,
  onCanPlay,
  onLoadedMetadata,
  onTimeUpdate,
  onProgress,
  onEnded,
  onError,
  onTogglePlayPause,
  onSeekBy,
  onToggleMute,
  onVolumeChange,
  onPlayAdjacentTrack,
  onSetActiveMenu,
  onToggleMenu,
  onSelectPlaylist,
  onPlayTrack,
  onAddFiles,
  onAddCurrentMedia,
  onRemoveTrack,
  onMoveTrack,
  onCreatePlaylist,
  onAddCurrentMediaToPlaylist,
  onDeletePlaylist,
  onCycleLoopMode,
  onToggleShuffle,
  onSelectPlaybackRate,
  onToggleVideoMode,
}: PlayerAudioViewProps) {
  const VolumeIcon =
    effectiveVolume === 0 ? VolumeX : effectiveVolume < 0.5 ? Volume1 : Volume2;

  return (
    <div className="relative flex w-full max-w-lg flex-col items-center gap-6 px-6">
      {renderMediaElement && (
        <audio
          key={media.mediaUrl}
          ref={onAudioElementChange}
          src={media.mediaUrl}
          autoPlay
          onPlay={onPlay}
          onPause={onPause}
          onWaiting={onWaiting}
          onPlaying={onPlaying}
          onCanPlay={onCanPlay}
          onLoadedMetadata={(e) => {
            e.currentTarget.volume = volume;
            e.currentTarget.muted = isMuted;
            e.currentTarget.playbackRate = playbackRate;
            onLoadedMetadata(e.currentTarget.duration || 0);
          }}
          onTimeUpdate={(e) => {
            if (!isDraggingSeek) {
              onTimeUpdate(e.currentTarget.currentTime);
            }
          }}
          onProgress={(e) => {
            const { buffered } = e.currentTarget;
            onProgress(
              buffered.length > 0 ? buffered.end(buffered.length - 1) : null,
            );
          }}
          onEnded={onEnded}
          onError={onError}
        />
      )}

      <div className="bg-card/80 w-full rounded-2xl border p-6 shadow-xl backdrop-blur">
        <div className="flex flex-col items-center gap-4 text-center">
          {showLyrics && lyrics ? (
            <div className="bg-muted/40 w-full overflow-hidden rounded-2xl border shadow-inner">
              <PlayerLyricsView
                lyrics={lyrics}
                currentTime={displayedTime}
                onSeekTo={(time) => onSeekTo?.(time)}
              />
            </div>
          ) : (
            <div className="bg-muted relative flex h-44 w-44 items-center justify-center overflow-hidden rounded-2xl border shadow-lg">
              {media.thumbnail ? (
                <img
                  src={media.thumbnail}
                  alt={media.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Music className="text-muted-foreground h-14 w-14" />
              )}
            </div>
          )}

          <div className="max-w-full min-w-0 space-y-0.5">
            <h2 className="text-foreground truncate text-sm font-semibold">
              {media.title}
            </h2>
            <div className="flex items-center justify-center gap-2">
              {media.uploader && (
                <p className="text-muted-foreground truncate text-xs">
                  {media.uploader}
                </p>
              )}
              {media.quality && (
                <Badge
                  variant="secondary"
                  title="Quality"
                  className="text-[10px]"
                >
                  {media.quality}
                </Badge>
              )}
            </div>
          </div>

          <div className="w-full space-y-1.5 pt-1">
            {seekBar}
            <div className="text-muted-foreground flex items-center justify-between font-mono text-[11px] tabular-nums">
              <span>{formatPlayerTime(displayedTime)}</span>
              <span>{formatPlayerTime(duration)}</span>
            </div>
          </div>

          <div
            ref={controlsBarRef}
            className="flex w-full items-center justify-between pt-1"
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? "Unmute" : "Mute"}
                className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors"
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
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="accent-primary h-1 w-12 cursor-pointer"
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
                  onClick={() => onPlayAdjacentTrack(-1)}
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
                onClick={() => onSeekBy(-10)}
                title="Rewind 10s"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                className="h-11 w-11 rounded-full shadow-md"
                onClick={onTogglePlayPause}
                title={isPlaying ? "Pause" : "Play"}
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
                onClick={() => onSeekBy(10)}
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
                  onClick={() => onPlayAdjacentTrack(1)}
                  title="Next track (N)"
                >
                  <SkipForward className="h-4 w-4" />
                </Button>
              )}
            </div>

            <div className="flex items-center gap-1">
              {onToggleVideoMode && media.mode === "video" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-foreground h-8 w-8"
                  onClick={onToggleVideoMode}
                  title="Switch to video mode"
                  aria-label="Switch to video mode"
                >
                  <Clapperboard className="h-4 w-4" />
                </Button>
              )}
              {lyrics && onToggleLyrics && (
                <Button
                  type="button"
                  variant={showLyrics ? "secondary" : "ghost"}
                  size="icon"
                  className="text-muted-foreground hover:text-foreground h-8 w-8"
                  onClick={onToggleLyrics}
                  title={showLyrics ? "Hide lyrics" : "Show lyrics"}
                  aria-label={showLyrics ? "Hide lyrics" : "Show lyrics"}
                >
                  <MicVocal className="h-4 w-4" />
                </Button>
              )}
              <Button
                type="button"
                variant={loopMode !== "none" ? "secondary" : "ghost"}
                size="icon"
                className="text-muted-foreground hover:text-foreground h-8 w-8"
                onClick={onCycleLoopMode}
                title={
                  loopMode === "one"
                    ? "Repeat one"
                    : loopMode === "all"
                      ? "Repeat all"
                      : "Repeat off"
                }
                aria-label={
                  loopMode === "one"
                    ? "Repeat one"
                    : loopMode === "all"
                      ? "Repeat all"
                      : "Repeat off"
                }
              >
                {loopMode === "one" ? (
                  <Repeat1 className="h-4 w-4" />
                ) : (
                  <Repeat className="h-4 w-4" />
                )}
              </Button>
              <PlaylistMenu
                playlists={playlists}
                activePlaylist={activePlaylist}
                currentMedia={media}
                open={activeMenu === "playlist"}
                shuffleEnabled={shuffleEnabled}
                onToggleMenu={() => onToggleMenu("playlist")}
                onCloseMenu={() => onSetActiveMenu(null)}
                onSelectPlaylist={onSelectPlaylist}
                onPlayTrack={onPlayTrack}
                onAddFiles={onAddFiles}
                onAddCurrentMedia={onAddCurrentMedia}
                onRemoveTrack={onRemoveTrack}
                onMoveTrack={onMoveTrack}
                onCreatePlaylist={onCreatePlaylist}
                onAddCurrentMediaToPlaylist={onAddCurrentMediaToPlaylist}
                onDeletePlaylist={onDeletePlaylist}
                onToggleShuffle={onToggleShuffle}
              />
              <div className="relative">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground hover:text-foreground h-8 px-2 font-mono text-xs"
                  onClick={() => onToggleMenu("speed")}
                  title="Playback speed"
                >
                  {playbackRate}x
                </Button>
                {activeMenu === "speed" && (
                  <div className="bg-popover absolute right-0 bottom-full z-40 mb-2 w-28 rounded-xl border p-1 shadow-xl">
                    {PLAYBACK_RATES.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => onSelectPlaybackRate(rate)}
                        className="text-popover-foreground hover:bg-accent flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors"
                      >
                        <span className="font-mono">{rate}x</span>
                        {playbackRate === rate && (
                          <Check className="text-primary h-3.5 w-3.5" />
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
  );
}
