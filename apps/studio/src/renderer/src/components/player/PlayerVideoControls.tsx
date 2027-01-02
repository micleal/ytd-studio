// oxlint-disable jsx-a11y/click-events-have-key-events jsx-a11y/no-static-element-interactions
import type { ReactNode, RefObject } from "react";

import {
  Check,
  AudioLines,
  Gauge,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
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
  Minus,
  Plus,
} from "lucide-react";

import type {
  MediaPayload,
  PlayerMediaPlaylist,
  PlayerMediaState,
  PlayerSubtitleTrack,
  PlaylistLoopMode,
  SubtitleColor,
} from "@ytd/shared";
import { PLAYBACK_RATES, formatPlayerTime } from "@ytd/shared";

import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";
import { PlaylistMenu } from "./PlaylistMenu";
import { PlaylistSidebarTrigger } from "./PlaylistSidebar";
import { SubtitlesMenu } from "./SubtitlesMenu";

interface PlayerVideoControlsProps {
  media: PlayerMediaState;
  controlsBarRef: RefObject<HTMLDivElement | null>;
  isPlayerFullscreen: boolean;
  showHud: boolean;
  isBuffering: boolean;
  isPlaying: boolean;
  isBackward: boolean;
  backwardTime: number;
  isForward: boolean;
  forwardTime: number;
  displayedTime: number;
  duration: number;
  isMuted: boolean;
  effectiveVolume: number;
  playbackRate: number;
  activeMenu: "subtitles" | "speed" | "playlist" | null;
  playlists: readonly PlayerMediaPlaylist[];
  activePlaylist: PlayerMediaPlaylist | null;
  loopMode: PlaylistLoopMode;
  shuffleEnabled: boolean;
  hasPreviousTrack: boolean;
  hasNextTrack: boolean;
  subtitles: PlayerSubtitleTrack[];
  activeSubtitleTrack: PlayerSubtitleTrack | null;
  activeSubtitleId: string | null;
  subtitlesLoading: boolean;
  subtitleBackgroundEnabled: boolean;
  subtitleColor: SubtitleColor;
  seekBar: ReactNode;
  onSurfaceClick: () => void;
  onSurfaceDoubleClick: () => void;
  onToggleFullscreen: () => void;
  onTogglePlayPause: () => void;
  onSeekBy: (delta: number) => void;
  onToggleMute: () => void;
  onVolumeChange: (volume: number) => void;
  onPlayAdjacentTrack: (direction: -1 | 1) => void;
  onControlsMouseEnter: () => void;
  onControlsMouseLeave: () => void;
  onSetActiveMenu: (menu: "subtitles" | "speed" | "playlist" | null) => void;
  onToggleMenu: (menu: "subtitles" | "speed" | "playlist") => void;
  onSelectPlaylist: (playlist: PlayerMediaPlaylist | null) => void;
  onPlayTrack: (track: MediaPayload) => void;
  onAddFiles: () => void;
  onAddCurrentMedia: () => void;
  onAddCurrentMediaToPlaylist: (id: string) => void;
  onRemoveTrack: (filepath: string) => void;
  onMoveTrack: (index: number, direction: -1 | 1) => void;
  onCreatePlaylist: (label: string) => void;
  onDeletePlaylist: (id: string) => void;
  onCycleLoopMode: () => void;
  onToggleShuffle: () => void;
  onToggleSubtitles: () => void;
  onSelectSubtitleTrack: (trackId: string | null) => void;
  onLoadExternalSubtitle: () => void;
  onSubtitleBackgroundEnabledChange: (enabled: boolean) => void;
  onSubtitleColorChange: (color: SubtitleColor) => void;
  onSelectPlaybackRate: (rate: number) => void;
  onTogglePictureInPicture: () => void;
  musicOnly: boolean;
  onToggleMusicOnly: () => void;
}

export function PlayerVideoControls({
  media,
  controlsBarRef,
  isPlayerFullscreen,
  showHud,
  isBuffering,
  isPlaying,
  isBackward,
  backwardTime,
  isForward,
  forwardTime,
  displayedTime,
  duration,
  isMuted,
  effectiveVolume,
  playbackRate,
  activeMenu,
  playlists,
  activePlaylist,
  loopMode,
  shuffleEnabled,
  hasPreviousTrack,
  hasNextTrack,
  subtitles,
  activeSubtitleTrack,
  activeSubtitleId,
  subtitlesLoading,
  subtitleBackgroundEnabled,
  subtitleColor,
  seekBar,
  onSurfaceClick,
  onSurfaceDoubleClick,
  onToggleFullscreen,
  onTogglePlayPause,
  onSeekBy,
  onToggleMute,
  onVolumeChange,
  onPlayAdjacentTrack,
  onControlsMouseEnter,
  onControlsMouseLeave,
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
  onToggleSubtitles,
  onSelectSubtitleTrack,
  onLoadExternalSubtitle,
  onSubtitleBackgroundEnabledChange,
  onSubtitleColorChange,
  onSelectPlaybackRate,
  onTogglePictureInPicture,
  musicOnly,
  onToggleMusicOnly,
}: PlayerVideoControlsProps) {
  const VolumeIcon =
    effectiveVolume === 0 ? VolumeX : effectiveVolume < 0.5 ? Volume1 : Volume2;

  return (
    <>
      {/* Keep the surface above controls for pointer input while the video paints above it. */}
      <div
        onClick={onSurfaceClick}
        onDoubleClick={onSurfaceDoubleClick}
        className="absolute inset-0 z-10"
      />
      {/* Playlist sheet and Fullscreen Top Overlay Bar */}
      {(isPlayerFullscreen || (activePlaylist && media.mode !== "audio")) && (
        <div
          className={`pointer-events-none absolute inset-x-0 z-20 flex items-center justify-between transition-opacity duration-200 ${
            isPlayerFullscreen
              ? "top-0 bg-linear-to-b from-black/80 via-black/40 to-transparent px-5 py-4"
              : "top-10 px-4"
          } ${showHud ? "opacity-100" : "opacity-0"}`}
        >
          <div className="min-w-0 pr-4">
            {isPlayerFullscreen && (
              <>
                <p className="truncate text-sm font-medium text-white drop-shadow">
                  {media.title}
                </p>
                {media.uploader && (
                  <p className="truncate text-xs text-white/70">
                    {media.uploader}
                  </p>
                )}
              </>
            )}
          </div>
          <div className="flex gap-1">
            <PlaylistSidebarTrigger
              activePlaylist={activePlaylist}
              currentMedia={media}
              isPlayerFullscreen={isPlayerFullscreen}
              showHud={showHud}
            />
            {isPlayerFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <Minimize className="h-3.5 w-3.5" />
                Exit Fullscreen
              </button>
            )}
          </div>
        </div>
      )}

      {/* Center Buffering / Paused Overlay */}
      {(isBuffering || !isPlaying) && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          {isBuffering ? (
            <div className="flex size-16 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md">
              <Loader2 className="size-8 animate-spin" />
            </div>
          ) : (
            <Button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePlayPause();
              }}
              aria-label="Play video"
              className="pointer-events-auto flex size-16 items-center justify-center rounded-full bg-black/55 text-white shadow-2xl ring-1 ring-white/20 backdrop-blur-md transition-transform hover:scale-105 hover:bg-black/75"
            >
              <Play className="size-7 fill-current" />
            </Button>
          )}
        </div>
      )}

      {isBackward && backwardTime > 0 && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="flex size-16 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md">
            <RotateCcw className="absolute size-12 animate-spin [animation-direction:reverse]" />
            <span className="flex items-center justify-center text-sm">
              <Minus className="size-2.5" />
              {backwardTime}
            </span>
          </div>
        </div>
      )}

      {isForward && forwardTime > 0 && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="flex size-16 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md">
            <RotateCw className="absolute size-12 animate-spin" />
            <span className="flex items-center justify-center text-sm">
              <Plus className="size-2.5" />
              {forwardTime}
            </span>
          </div>
        </div>
      )}

      {/* Bottom Gradient & Custom Video Controls */}
      <div
        ref={controlsBarRef}
        onMouseEnter={onControlsMouseEnter}
        onMouseLeave={onControlsMouseLeave}
        className={`absolute inset-x-0 bottom-0 z-30 bg-linear-to-t from-black/90 via-black/55 to-transparent px-4 pt-10 pb-3 transition-opacity duration-200 ${
          showHud
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
      >
        {/* Seek Progress Track */}
        {seekBar}

        {/* Control Buttons Row */}
        <div className="mt-1 flex items-center justify-between gap-2 text-white">
          {/* Left Controls */}
          <div className="flex items-center gap-1">
            {activePlaylist && activePlaylist.medias.length > 0 && (
              <button
                type="button"
                disabled={!hasPreviousTrack}
                onClick={() => onPlayAdjacentTrack(-1)}
                aria-label="Previous track"
                title="Previous track (P)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <SkipBack className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onTogglePlayPause}
              aria-label={isPlaying ? "Pause" : "Play"}
              title={isPlaying ? "Pause (Space)" : "Play (Space)"}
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
                onClick={() => onPlayAdjacentTrack(1)}
                aria-label="Next track"
                title="Next track (N)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onSeekBy(-10)}
              aria-label="Rewind 10 seconds"
              title="Rewind 10s (J)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onSeekBy(10)}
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
                onClick={onToggleMute}
                aria-label={isMuted ? "Unmute" : "Mute"}
                title={isMuted ? "Unmute (M)" : "Mute (M)"}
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
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="accent-primary h-1 w-16 cursor-pointer sm:w-20"
              />
            </div>

            {/* Time Display */}
            <span className="ml-2 font-mono text-xs text-white/90 tabular-nums">
              {formatPlayerTime(displayedTime)}
              <span className="text-white/50">
                {" "}
                / {formatPlayerTime(duration)}
              </span>
            </span>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1">
            {media.quality && (
              <Badge variant="secondary" title="Quality">
                {media.quality}
              </Badge>
            )}
            <button
              type="button"
              onClick={onCycleLoopMode}
              aria-label={
                loopMode === "one"
                  ? "Repeat one"
                  : loopMode === "all"
                    ? "Repeat all"
                    : "Repeat off"
              }
              title={
                loopMode === "one"
                  ? "Repeat one"
                  : loopMode === "all"
                    ? "Repeat all"
                    : "Repeat off"
              }
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                loopMode !== "none"
                  ? "bg-primary/25 ring-primary/60 hover:bg-primary/35 text-white ring-1"
                  : "text-white/85 hover:bg-white/15 hover:text-white"
              }`}
            >
              {loopMode === "one" ? (
                <Repeat1 className="h-4 w-4" />
              ) : (
                <Repeat className="h-4 w-4" />
              )}
            </button>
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
              onAddCurrentMediaToPlaylist={onAddCurrentMediaToPlaylist}
              onCreatePlaylist={onCreatePlaylist}
              onDeletePlaylist={onDeletePlaylist}
              onToggleShuffle={onToggleShuffle}
            />
            <SubtitlesMenu
              tracks={subtitles}
              activeTrack={activeSubtitleTrack}
              activeTrackId={activeSubtitleId}
              backgroundEnabled={subtitleBackgroundEnabled}
              subtitleColor={subtitleColor}
              open={activeMenu === "subtitles"}
              loading={subtitlesLoading}
              onToggleMenu={() => onToggleMenu("subtitles")}
              onToggleSubtitles={onToggleSubtitles}
              onSelectTrack={onSelectSubtitleTrack}
              onLoadExternalSubtitle={onLoadExternalSubtitle}
              onCloseMenu={() => onSetActiveMenu(null)}
              onBackgroundEnabledChange={onSubtitleBackgroundEnabledChange}
              onSubtitleColorChange={onSubtitleColorChange}
            />

            {/* Playback Speed */}
            <div className="relative">
              <button
                type="button"
                onClick={() => onToggleMenu("speed")}
                aria-label="Playback speed"
                aria-expanded={activeMenu === "speed"}
                title="Playback speed"
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-white/85 transition-colors hover:bg-white/15 hover:text-white"
              >
                <Gauge className="h-3.5 w-3.5" />
                <span className="font-mono text-[11px]">{playbackRate}x</span>
              </button>

              {activeMenu === "speed" && (
                <div className="absolute right-0 bottom-full z-40 mb-2.5 w-32 rounded-xl border border-white/15 bg-zinc-950/95 p-1 text-white shadow-2xl backdrop-blur-md">
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-white/60">
                    Speed
                  </div>
                  {PLAYBACK_RATES.map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => onSelectPlaybackRate(rate)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-white/90 transition-colors hover:bg-white/10"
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

            {/* Picture in Picture */}
            {document.pictureInPictureEnabled && (
              <button
                type="button"
                onClick={onTogglePictureInPicture}
                aria-label="Picture in Picture"
                title="Picture in Picture"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white"
              >
                <PictureInPicture2 className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMusicOnly}
              aria-label={
                musicOnly ? "Switch to video mode" : "Switch to music only mode"
              }
              title={musicOnly ? "Switch to video mode" : "Music only"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white"
            >
              <AudioLines className="h-4 w-4" />
            </button>

            {/* Fullscreen */}
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isPlayerFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              title={
                isPlayerFullscreen ? "Exit Fullscreen (F)" : "Fullscreen (F)"
              }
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
  );
}
