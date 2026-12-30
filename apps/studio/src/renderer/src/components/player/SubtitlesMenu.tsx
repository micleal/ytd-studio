import { useState } from "react";

import {
  Captions,
  Check,
  ChevronDown,
  FilePlus,
  Settings2,
} from "lucide-react";

import type { PlayerSubtitleTrack, SubtitleColor } from "@ytd/shared";

import { Skeleton } from "@ytd/ui/components/skeleton";

interface SubtitlesMenuProps {
  tracks: PlayerSubtitleTrack[];
  activeTrack: PlayerSubtitleTrack | null;
  activeTrackId: string | null;
  backgroundEnabled: boolean;
  subtitleColor: SubtitleColor;
  open: boolean;
  loading: boolean;
  onToggleMenu: () => void;
  onToggleSubtitles: () => void;
  onSelectTrack: (trackId: string | null) => void;
  onLoadExternalSubtitle: () => void;
  onCloseMenu: () => void;
  onBackgroundEnabledChange: (enabled: boolean) => void;
  onSubtitleColorChange: (color: SubtitleColor) => void;
}

export function SubtitlesMenu({
  tracks,
  activeTrack,
  activeTrackId,
  backgroundEnabled,
  subtitleColor,
  open,
  loading,
  onToggleMenu,
  onToggleSubtitles,
  onSelectTrack,
  onLoadExternalSubtitle,
  onCloseMenu,
  onBackgroundEnabledChange,
  onSubtitleColorChange,
}: SubtitlesMenuProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggleMenu}
        aria-label="Subtitles"
        aria-expanded={open}
        title="Subtitles (C)"
        className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors ${
          activeTrack
            ? "bg-primary/25 ring-primary/60 hover:bg-primary/35 text-white ring-1"
            : "text-white/85 hover:bg-white/15 hover:text-white"
        }`}
      >
        <Captions className="h-4 w-4" />
        {activeTrack && (
          <span className="hidden max-w-20 truncate text-[11px] sm:inline">
            {activeTrack.language !== "und"
              ? activeTrack.language.toUpperCase()
              : activeTrack.label}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 bottom-full z-40 mb-2.5 w-64 overflow-hidden rounded-xl border border-white/15 bg-zinc-950/95 text-white shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
            <span className="text-xs font-semibold text-white/90">
              Subtitles
            </span>
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={onToggleSubtitles}
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                activeTrack
                  ? "bg-primary text-primary-foreground"
                  : "bg-white/10 text-white/75 hover:bg-white/20"
              }`}
            >
              {activeTrack ? "Active" : "Off"}
            </button>
          </div>

          <div className="max-h-52 overflow-y-auto p-1">
            <button
              type="button"
              onClick={() => {
                onSelectTrack(null);
                onCloseMenu();
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-white/90 transition-colors hover:bg-white/10"
            >
              <span>Off</span>
              {activeTrackId === null && (
                <Check className="text-primary h-3.5 w-3.5" />
              )}
            </button>

            {loading ? (
              <div className="flex items-center gap-2 px-2.5 py-2 text-xs text-white/60">
                <Skeleton className="h-3 w-3 rounded-full" />
                <Skeleton className="h-3 w-28" />
              </div>
            ) : tracks.length === 0 ? (
              <div className="px-2.5 py-2 text-[11px] text-white/55">
                No embedded or local subtitles found.
              </div>
            ) : (
              tracks.map((track) => {
                const isSelected = track.id === activeTrackId;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      onSelectTrack(track.id);
                      onCloseMenu();
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-white/90 transition-colors hover:bg-white/10"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{track.label}</p>
                      <p className="truncate text-[10px] text-white/50">
                        {track.source === "embedded" ? "Embedded" : "File"}
                        {track.language && track.language !== "und"
                          ? ` • ${track.language}`
                          : ""}
                      </p>
                    </div>
                    {isSelected && (
                      <Check className="text-primary h-3.5 w-3.5 shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-white/10 p-1">
            <button
              type="button"
              aria-expanded={settingsOpen}
              onClick={() => setSettingsOpen((prev) => !prev)}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              <span className="inline-flex items-center gap-2">
                <Settings2 className="h-3.5 w-3.5 text-white/70" />
                Subtitle appearance
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-white/60 transition-transform ${settingsOpen ? "rotate-180" : ""}`}
              />
            </button>
            {settingsOpen && (
              <div className="space-y-2 px-2.5 pt-1 pb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-white/65">Background</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={backgroundEnabled}
                    onClick={() =>
                      onBackgroundEnabledChange(!backgroundEnabled)
                    }
                    className={`rounded-md px-2 py-1 text-[11px] transition-colors ${backgroundEnabled ? "bg-white/15 text-white" : "bg-white/5 text-white/65 hover:bg-white/10"}`}
                  >
                    {backgroundEnabled ? "On" : "Off"}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-white/65">Text color</span>
                  <div className="flex rounded-md bg-white/5 p-0.5">
                    {(["white", "yellow"] as const).map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-pressed={subtitleColor === color}
                        onClick={() => onSubtitleColorChange(color)}
                        className={`rounded px-2 py-1 text-[11px] transition-colors ${subtitleColor === color ? "bg-white/15 text-white" : "text-white/55 hover:text-white/80"}`}
                      >
                        <span
                          className={
                            color === "yellow"
                              ? "text-yellow-300"
                              : "text-white"
                          }
                        >
                          {color === "white" ? "White" : "Yellow"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-white/10 p-1">
            <button
              type="button"
              onClick={onLoadExternalSubtitle}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              <FilePlus className="h-3.5 w-3.5 text-white/70" />
              <span>Load subtitle file...</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
