// oxlint-disable jsx-a11y/media-has-caption
import type { SyntheticEvent } from "react";
import { useEffect, useRef } from "react";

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
  isPictureInPicture: boolean;
  onPictureInPictureChange: (isPictureInPicture: boolean) => void;
  volume: number;
  muted: boolean;
  playbackRate: number;
  subtitleFontSize: number;
  subtitleBackgroundEnabled: boolean;
  subtitleColor: SubtitleColor;
  subtitleControlsVisible: boolean;
  isDraggingSeek: boolean;
  hidden?: boolean;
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

export function PlayerVideoView({
  media,
  src,
  activeSubtitleTrack,
  isPictureInPicture,
  onPictureInPictureChange,
  volume,
  muted,
  playbackRate,
  subtitleFontSize,
  subtitleBackgroundEnabled,
  subtitleColor,
  subtitleControlsVisible,
  isDraggingSeek,
  hidden = false,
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

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onEnter = () => onPictureInPictureChange(true);
    const onLeave = () => onPictureInPictureChange(false);
    video.addEventListener("enterpictureinpicture", onEnter);
    video.addEventListener("leavepictureinpicture", onLeave);
    return () => {
      video.removeEventListener("enterpictureinpicture", onEnter);
      video.removeEventListener("leavepictureinpicture", onLeave);
    };
  }, [onPictureInPictureChange, videoSrc]);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${hidden ? "z-0 opacity-0" : "z-0 bg-black"}`}
    >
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
        className="block h-full w-full object-contain object-center outline-none"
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
        isPictureInPicture={isPictureInPicture}
        fontSize={subtitleFontSize}
        backgroundEnabled={subtitleBackgroundEnabled}
        subtitleColor={subtitleColor}
        controlsVisible={subtitleControlsVisible}
        onPgsError={onSubtitleError}
      />
    </div>
  );
}
