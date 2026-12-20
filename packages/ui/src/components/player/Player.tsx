import { useRef, type SyntheticEvent } from "react";
import type {
  PlayerMediaState,
  PlayerSubtitleTrack,
  SubtitleColor,
} from "@ytd/shared";
import { SubtitleRenderer, SubtitleTrack } from "./Subtitles";

interface PlayerProps {
  media: PlayerMediaState;
  src?: string;
  activeSubtitleTrack: PlayerSubtitleTrack | null;
  volume: number;
  muted: boolean;
  playbackRate: number;
  subtitleFontSize: number;
  subtitleBackgroundEnabled: boolean;
  subtitleColor: SubtitleColor;
  subtitleControlsVisible: boolean;
  isDraggingSeek: boolean;
  getSubtitleContent: (trackId: string) => Promise<string | null>;
  onElementChange: (element: HTMLVideoElement | null) => void;
  onPlay: () => void;
  onPause: () => void;
  onWaiting: () => void;
  onSeeking: () => void;
  onSeeked: () => void;
  onPlaying: () => void;
  onCanPlay: () => void;
  onLoadedMetadata: (element: HTMLVideoElement) => void;
  onTimeUpdate: (time: number) => void;
  onProgress: (bufferedEnd: number | null) => void;
  onEnded: () => void;
  onError: () => void;
  onSubtitleError: () => void;
}

export function Player({
  media,
  src,
  activeSubtitleTrack,
  volume,
  muted,
  playbackRate,
  subtitleFontSize,
  subtitleBackgroundEnabled,
  subtitleColor,
  subtitleControlsVisible,
  isDraggingSeek,
  getSubtitleContent,
  onElementChange,
  onPlay,
  onPause,
  onWaiting,
  onSeeking,
  onSeeked,
  onPlaying,
  onCanPlay,
  onLoadedMetadata,
  onTimeUpdate,
  onProgress,
  onEnded,
  onError,
  onSubtitleError,
}: PlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const handleLoadedMetadata = (event: SyntheticEvent<HTMLVideoElement>) => {
    const video = event.currentTarget;
    video.volume = volume;
    video.muted = muted;
    video.playbackRate = playbackRate;
    onLoadedMetadata(video);
  };

  const videoSrc = src ?? media.mediaUrl;

  return (
    <>
      <video
        key={videoSrc}
        ref={(video) => {
          videoRef.current = video;
          onElementChange(video);
        }}
        src={videoSrc}
        autoPlay
        playsInline
        poster={media.thumbnail ?? undefined}
        className="pointer-events-none relative z-20 h-full w-full bg-black object-contain outline-none"
        onPlay={onPlay}
        onPause={onPause}
        onWaiting={onWaiting}
        onSeeking={onSeeking}
        onSeeked={onSeeked}
        onPlaying={onPlaying}
        onCanPlay={onCanPlay}
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={(event) => {
          if (!isDraggingSeek) onTimeUpdate(event.currentTarget.currentTime);
        }}
        onProgress={(event) => {
          const { buffered } = event.currentTarget;
          onProgress(
            buffered.length > 0 ? buffered.end(buffered.length - 1) : null,
          );
        }}
        onEnded={onEnded}
        onError={onError}
      >
        <SubtitleTrack
          track={activeSubtitleTrack}
          getSubtitleContent={getSubtitleContent}
        />
      </video>
      <SubtitleRenderer
        track={activeSubtitleTrack}
        videoRef={videoRef}
        fontSize={subtitleFontSize}
        backgroundEnabled={subtitleBackgroundEnabled}
        subtitleColor={subtitleColor}
        controlsVisible={subtitleControlsVisible}
        onPgsError={onSubtitleError}
      />
    </>
  );
}
