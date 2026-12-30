import { useEffect, useMemo, useRef } from "react";

import { parseLrc } from "@ytd/shared";

import { cn } from "@ytd/ui/lib/utils";
import { ScrollArea } from "@ytd/ui/components/scroll-area";

interface PlayerLyricsViewProps {
  lyrics: string;
  currentTime: number;
  onSeekTo: (time: number) => void;
}

export function PlayerLyricsView({
  lyrics,
  currentTime,
  onSeekTo,
}: PlayerLyricsViewProps) {
  const lines = useMemo(() => parseLrc(lyrics), [lyrics]);
  const hasTimestamps = useMemo(
    () => lines.some((line) => line.time !== null),
    [lines],
  );
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  const activeIndex = useMemo(() => {
    if (!hasTimestamps) return -1;
    let index = -1;
    for (let i = 0; i < lines.length; i += 1) {
      const time = lines[i]?.time;
      if (time !== null && time !== undefined && time <= currentTime) {
        index = i;
      } else if (time !== null && time !== undefined && time > currentTime) {
        break;
      }
    }
    return index;
  }, [currentTime, hasTimestamps, lines]);

  useEffect(() => {
    if (activeIndex < 0) return;
    activeLineRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [activeIndex]);

  if (lines.length === 0) {
    return null;
  }

  return (
    <ScrollArea className="h-56 w-full text-left">
      <div className="flex flex-col gap-3 px-3 py-10">
        {lines.map((line, index) => {
          const isActive = hasTimestamps && index === activeIndex;
          const isPast =
            hasTimestamps && activeIndex >= 0 && index < activeIndex;
          const isSeekable = line.time !== null;

          return (
            <button
              key={`${index}-${line.time ?? "plain"}`}
              ref={isActive ? activeLineRef : undefined}
              type="button"
              disabled={!isSeekable}
              onClick={() => {
                if (line.time !== null) {
                  onSeekTo(line.time);
                }
              }}
              className={cn(
                "w-full rounded-md px-2 py-0.5 text-left transition-all duration-200",
                isSeekable && "hover:text-foreground cursor-pointer",
                !isSeekable && "cursor-default",
                hasTimestamps
                  ? isActive
                    ? "text-foreground origin-left scale-[1.02] text-base font-semibold"
                    : isPast
                      ? "text-muted-foreground/50 text-sm font-medium"
                      : "text-muted-foreground/75 text-sm font-medium"
                  : "text-foreground/90 text-sm leading-relaxed",
              )}
            >
              {line.text}
            </button>
          );
        })}
      </div>
    </ScrollArea>
  );
}
