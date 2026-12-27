import type { PointerEvent, RefObject } from "react";

import { formatPlayerTime } from "@ytd/shared";

interface PlayerSeekBarProps {
  progressBarRef: RefObject<HTMLDivElement | null>;
  compact?: boolean;
  isAudio: boolean;
  duration: number;
  displayedTime: number;
  progressPercent: number;
  bufferedPercent: number;
  isDraggingSeek: boolean;
  hoverSeek: { time: number; percent: number } | null;
  seekThumbnail: string | null;
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerLeave: () => void;
}

export function PlayerSeekBar({
  progressBarRef,
  compact = false,
  isAudio,
  duration,
  displayedTime,
  progressPercent,
  bufferedPercent,
  isDraggingSeek,
  hoverSeek,
  seekThumbnail,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerLeave,
}: PlayerSeekBarProps) {
  return (
    <div
      ref={progressBarRef}
      role="slider"
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(displayedTime)}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerLeave}
      className={`group/seek relative flex w-full cursor-pointer touch-none items-center ${
        compact ? "h-4" : "h-5"
      }`}
    >
      {hoverSeek && duration > 0 && (
        <div
          className="pointer-events-none absolute bottom-full z-50 mb-2 -translate-x-1/2 rounded-lg border border-white/15 bg-zinc-950 p-1.5 text-white shadow-xl"
          style={{
            left: `${Math.min(Math.max(hoverSeek.percent, 4), 96)}%`,
          }}
        >
          {seekThumbnail && (
            <img
              src={seekThumbnail}
              alt=""
              className="mb-1 block max-h-28 w-40 rounded object-contain"
            />
          )}
          <span className="block text-center font-mono text-[10px] font-medium tabular-nums">
            {formatPlayerTime(hoverSeek.time)}
          </span>
        </div>
      )}

      <div
        className={`relative w-full overflow-hidden rounded-full transition-all duration-150 ${
          isAudio
            ? "bg-muted-foreground/25 h-1.5 group-hover/seek:h-2"
            : "h-1 bg-white/25 group-hover/seek:h-1.5"
        }`}
      >
        <div
          className={`absolute inset-y-0 left-0 rounded-full ${
            isAudio ? "bg-muted-foreground/35" : "bg-white/35"
          }`}
          style={{ width: `${bufferedPercent}%` }}
        />
        <div
          className="bg-primary absolute inset-y-0 left-0 rounded-full"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div
        className={`bg-primary pointer-events-none absolute -translate-x-1/2 rounded-full shadow-md ring-2 ring-white/90 transition-transform duration-150 ${
          isDraggingSeek
            ? "h-3.5 w-3.5 scale-110"
            : "h-3 w-3 scale-0 group-hover/seek:scale-100"
        }`}
        style={{ left: `${progressPercent}%` }}
      />
    </div>
  );
}
