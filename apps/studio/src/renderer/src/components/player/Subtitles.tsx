import type { RefObject } from "react";
import { useEffect, useRef, useState } from "react";

import { PgsRenderer } from "libpgs";
import pgsWorkerUrl from "libpgs/dist/libpgs.worker.js?url";

import type { PlayerSubtitleTrack, SubtitleColor } from "@ytd/shared";

interface SubtitleTrackProps {
  track: PlayerSubtitleTrack | null;
  getSubtitleContent: (trackId: string) => Promise<string | null>;
}

export function SubtitleTrack({
  track,
  getSubtitleContent,
}: SubtitleTrackProps) {
  const [loadedTrack, setLoadedTrack] = useState<{
    id: string;
    src: string;
  } | null>(null);

  useEffect(() => {
    if (!track || track.format === "pgs") {
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;
    void getSubtitleContent(track.id).then((content) => {
      if (cancelled || !content) return;
      objectUrl = URL.createObjectURL(
        new Blob([content], { type: "text/vtt" }),
      );
      setLoadedTrack({ id: track.id, src: objectUrl });
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [getSubtitleContent, track]);

  if (!track || track.format === "pgs") return null;

  const src = loadedTrack?.id === track.id ? loadedTrack.src : undefined;

  return (
    <track
      key={track.id}
      kind="subtitles"
      src={src}
      srcLang={track.language}
      label={track.label}
      default
    />
  );
}

interface SubtitleRendererProps {
  track: PlayerSubtitleTrack | null;
  videoRef: RefObject<HTMLVideoElement | null>;
  isPictureInPicture: boolean;
  fontSize: number;
  backgroundEnabled: boolean;
  subtitleColor: SubtitleColor;
  controlsVisible: boolean;
  onPgsError: () => void;
}

export function SubtitleRenderer({
  track,
  videoRef,
  isPictureInPicture,
  fontSize,
  backgroundEnabled,
  subtitleColor,
  controlsVisible,
  onPgsError,
}: SubtitleRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cueText, setCueText] = useState("");
  const [bottomOffset, setBottomOffset] = useState(0);
  useEffect(() => {
    if (!track || track.format === "pgs") return;
    const video = videoRef.current;
    if (!video) return;

    let removeCueListener: (() => void) | null = null;
    const syncSubtitleModes = () => {
      const tracks = Array.from(video.textTracks);
      if (tracks.length === 0) return;
      removeCueListener?.();
      removeCueListener = null;

      const activeTrack =
        tracks.find(
          (candidate) =>
            candidate.label === track.label &&
            candidate.language === track.language,
        ) ?? tracks[tracks.length - 1];
      if (!activeTrack) return;

      const pictureInPicture = isPictureInPicture;

      for (const textTrack of tracks) {
        // Native rendering is needed because PiP only displays the video element.
        textTrack.mode =
          textTrack === activeTrack
            ? pictureInPicture
              ? "showing"
              : "hidden"
            : "disabled";
      }

      const updateCue = () => {
        const cue = Array.from(activeTrack.activeCues ?? []).find(
          (activeCue): activeCue is VTTCue => activeCue instanceof VTTCue,
        );
        setCueText(cue?.text ?? "");
      };

      activeTrack.addEventListener("cuechange", updateCue);
      removeCueListener = () =>
        activeTrack.removeEventListener("cuechange", updateCue);
      updateCue();
    };

    syncSubtitleModes();
    video.textTracks.addEventListener("addtrack", syncSubtitleModes);
    const updatePosition = () => {
      if (!video.videoWidth || !video.videoHeight) return;
      const bounds = video.getBoundingClientRect();
      const renderedHeight = Math.min(
        bounds.height,
        (bounds.width * video.videoHeight) / video.videoWidth,
      );
      const letterbox = (bounds.height - renderedHeight) / 2;
      setBottomOffset(letterbox + renderedHeight * 0.045);
    };

    updatePosition();
    video.addEventListener("loadedmetadata", updatePosition);
    window.addEventListener("resize", updatePosition);
    return () => {
      video.textTracks.removeEventListener("addtrack", syncSubtitleModes);
      removeCueListener?.();
      video.removeEventListener("loadedmetadata", updatePosition);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isPictureInPicture, track, videoRef]);

  useEffect(() => {
    if (!track || track.format !== "pgs") return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const renderer = new PgsRenderer({
      video,
      canvas,
      subUrl: track.src,
      workerUrl: pgsWorkerUrl,
      aspectRatio: "contain",
    });
    let isCurrentTrack = true;
    void renderer.ready.catch(() => {
      if (isCurrentTrack) onPgsError();
    });
    return () => {
      isCurrentTrack = false;
      renderer.dispose();
    };
  }, [track, videoRef, onPgsError]);

  if (track?.format === "pgs") {
    return (
      <canvas
        key={track.id}
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
        aria-hidden="true"
      />
    );
  }

  return track && cueText && !isPictureInPicture ? (
    <div
      className={`pointer-events-none absolute z-20 max-w-[90%] -translate-x-1/2 rounded-lg text-center leading-tight font-bold ${backgroundEnabled ? "bg-black/75 px-3 py-1.5 shadow-sm" : "bg-transparent px-0 py-0"}`}
      style={{
        left: "50%",
        bottom: bottomOffset + (controlsVisible ? 80 : 0),
        fontSize,
        color: subtitleColor === "yellow" ? "#fde047" : "#fff",
        textShadow: backgroundEnabled
          ? undefined
          : "0 1px 2px #000, 0 0 4px #000, 0 0 8px #000",
      }}
      aria-live="off"
    >
      {cueText}
    </div>
  ) : null;
}
