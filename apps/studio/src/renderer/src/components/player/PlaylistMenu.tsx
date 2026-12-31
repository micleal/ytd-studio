import { useState } from "react";

import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  FilePlus,
  ListMusic,
  Plus,
  Repeat,
  Repeat1,
  Shuffle,
  Trash2,
  X,
} from "lucide-react";

import type {
  MediaPayload,
  PlayerMediaPlaylist,
  PlayerMediaState,
  PlaylistLoopMode,
} from "@ytd/shared";
import { normalizeMediaPathForCompare } from "@ytd/shared";

import { Button } from "@ytd/ui/components/button";
import { ScrollArea } from "@ytd/ui/components/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@ytd/ui/components/tooltip";

export type { PlaylistLoopMode };

interface PlaylistMenuProps {
  playlists: readonly PlayerMediaPlaylist[];
  activePlaylist: PlayerMediaPlaylist | null;
  currentMedia: PlayerMediaState | null;
  open: boolean;
  loopMode: PlaylistLoopMode;
  shuffleEnabled: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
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
}

interface PlaylistTrackRowProps {
  track: MediaPayload;
  index: number;
  total: number;
  isActive: boolean;
  onPlay: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

function PlaylistTrackRow({
  track,
  index,
  total,
  isActive,
  onPlay,
  onMoveUp,
  onMoveDown,
  onRemove,
}: PlaylistTrackRowProps) {
  const subtitle = track.missing
    ? "File missing"
    : track.uploader || track.author;
  return (
    <div
      className={`group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition-colors ${
        isActive
          ? "bg-primary/20 text-white"
          : track.missing
            ? "text-white/50 hover:bg-white/10"
            : "text-white/85 hover:bg-white/10"
      }`}
    >
      <button
        type="button"
        onClick={onPlay}
        disabled={track.missing}
        title={track.missing ? `Missing file: ${track.filepath}` : track.title}
        className="flex min-w-0 flex-1 items-center gap-2 text-left disabled:cursor-not-allowed"
      >
        <span className="w-4 shrink-0 text-center font-mono text-[10px] text-white/45">
          {track.missing ? (
            <AlertTriangle className="mx-auto h-3 w-3 text-amber-400" />
          ) : isActive ? (
            "▶"
          ) : (
            index + 1
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className={`truncate font-medium ${track.missing ? "line-through decoration-white/30" : ""}`}>
            {track.title}
          </p>
          {subtitle && (
            <p
              className={`truncate text-[10px] ${
                track.missing ? "text-amber-400/90" : "text-white/50"
              }`}
            >
              {subtitle}
            </p>
          )}
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          type="button"
          disabled={index === 0}
          onClick={onMoveUp}
          aria-label="Move up"
          title="Move up"
          className="inline-flex h-5 w-5 items-center justify-center rounded text-white/60 hover:bg-white/10 hover:text-white disabled:opacity-30"
        >
          <ArrowUp className="h-3 w-3" />
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={onMoveDown}
          aria-label="Move down"
          title="Move down"
          className="inline-flex h-5 w-5 items-center justify-center rounded text-white/60 hover:bg-white/10 hover:text-white disabled:opacity-30"
        >
          <ArrowDown className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove from playlist"
          title="Remove"
          className="inline-flex h-5 w-5 items-center justify-center rounded text-white/60 hover:bg-red-500/20 hover:text-red-300"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}

export function PlaylistMenu({
  playlists,
  activePlaylist,
  currentMedia,
  open,
  loopMode,
  shuffleEnabled,
  onToggleMenu,
  onCloseMenu,
  onSelectPlaylist,
  onPlayTrack,
  onAddFiles,
  onAddCurrentMedia,
  onRemoveTrack,
  onMoveTrack,
  onAddCurrentMediaToPlaylist,
  onCreatePlaylist,
  onDeletePlaylist,
  onCycleLoopMode,
  onToggleShuffle,
}: PlaylistMenuProps) {
  const [showListPicker, setShowListPicker] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newLabel, setNewLabel] = useState("");

  const currentNorm = currentMedia
    ? normalizeMediaPathForCompare(currentMedia.filePath)
    : null;
  const trackCount = activePlaylist?.medias.length ?? 0;
  const isCurrentInPlaylist = Boolean(
    currentNorm &&
    activePlaylist?.medias.some(
      (m) => normalizeMediaPathForCompare(m.filepath) === currentNorm,
    ),
  );
  const isSavedPlaylist = Boolean(
    activePlaylist && playlists.some((p) => p.id === activePlaylist.id),
  );

  const handleCreateSubmit = () => {
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed);
    setNewLabel("");
    setCreating(false);
    setShowListPicker(false);
  };

  const LoopIcon = loopMode === "one" ? Repeat1 : Repeat;
  const loopTitle =
    loopMode === "one"
      ? "Repeat one"
      : loopMode === "all"
        ? "Repeat all"
        : "Repeat off";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggleMenu}
        aria-label="Playlist"
        aria-expanded={open}
        title="Playlist"
        className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors ${
          activePlaylist && trackCount > 0
            ? "bg-primary/25 ring-primary/60 hover:bg-primary/35 text-white ring-1"
            : "text-white/85 hover:bg-white/15 hover:text-white"
        }`}
      >
        <ListMusic className="h-4 w-4" />
        {activePlaylist && trackCount > 0 && (
          <span className="hidden max-w-20 truncate text-[11px] sm:inline">
            {trackCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 bottom-full z-40 mb-2.5 w-80 overflow-hidden rounded-xl border border-white/15 bg-zinc-950/95 text-white shadow-2xl backdrop-blur-md">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
            <button
              type="button"
              onClick={() => setShowListPicker((prev) => !prev)}
              className="flex min-w-0 items-center gap-1.5 text-left text-xs font-semibold text-white/90 hover:text-white"
            >
              <span className="truncate">
                {activePlaylist?.label ?? "Playlist"}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-white/60 transition-transform ${
                  showListPicker ? "rotate-180" : ""
                }`}
              />
            </button>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-label="Toggle shuffle"
                aria-pressed={shuffleEnabled}
                title={shuffleEnabled ? "Shuffle on" : "Shuffle off"}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors ${
                  shuffleEnabled
                    ? "bg-primary text-primary-foreground"
                    : "text-white/65 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onCycleLoopMode}
                aria-label={loopTitle}
                title={loopTitle}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors ${
                  loopMode !== "none"
                    ? "bg-primary text-primary-foreground"
                    : "text-white/65 hover:bg-white/10 hover:text-white"
                }`}
              >
                <LoopIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Saved Playlists Switcher */}
          {showListPicker && (
            <div className="border-b border-white/10 bg-white/5 p-1.5">
              <ScrollArea className="max-h-36">
                <div className="space-y-0.5 overflow-y-auto">
                  {playlists.length === 0 ? (
                    <p className="px-2 py-1.5 text-[11px] text-white/50">
                      No saved playlists yet.
                    </p>
                  ) : (
                    playlists.map((playlist) => {
                      const selected = activePlaylist?.id === playlist.id;
                      return (
                        <div
                          key={playlist.id}
                          className="flex items-center justify-between gap-1 rounded-md px-2 py-1 text-xs hover:bg-white/10"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectPlaylist(playlist);
                              setShowListPicker(false);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <span className="truncate">{playlist.label}</span>
                            <span className="shrink-0 text-[10px] text-white/45">
                              {playlist.medias.length}
                            </span>
                            {selected && (
                              <Check className="text-primary h-3 w-3 shrink-0" />
                            )}
                          </button>
                          {currentMedia && (
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <Button
                                    variant="ghost"
                                    size="icon-xs"
                                    type="button"
                                    onClick={() =>
                                      onAddCurrentMediaToPlaylist(playlist.id)
                                    }
                                    aria-label={`Add current to ${playlist.label}`}
                                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-white/50 hover:bg-green-500/20 hover:text-green-300"
                                  />
                                }
                              >
                                <Plus className="size-3" />
                              </TooltipTrigger>
                              <TooltipContent align="start" side="bottom">
                                {`Add current to ${playlist.label}`}
                              </TooltipContent>
                            </Tooltip>
                          )}
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  type="button"
                                  onClick={() => onDeletePlaylist(playlist.id)}
                                  aria-label={`Delete ${playlist.label}`}
                                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-white/50 hover:bg-red-500/20 hover:text-red-300"
                                />
                              }
                            >
                              <Trash2 className="size-3" />
                            </TooltipTrigger>
                            <TooltipContent align="start" side="bottom">
                              {`Delete ${playlist.label}`}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      );
                    })
                  )}
                </div>
              </ScrollArea>

              {creating ? (
                <div className="mt-1.5 flex items-center gap-1 px-1">
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleCreateSubmit();
                      if (e.key === "Escape") {
                        setCreating(false);
                        setNewLabel("");
                      }
                    }}
                    placeholder="Playlist name..."
                    autoFocus
                    className="focus:border-primary h-7 min-w-0 flex-1 rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white placeholder:text-white/40 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCreateSubmit}
                    className="bg-primary text-primary-foreground inline-flex h-7 items-center rounded-md px-2 text-[11px] font-medium"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="mt-1 flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-[11px] text-white/80 hover:bg-white/10 hover:text-white"
                >
                  <Plus className="h-3 w-3" />
                  <span>New playlist...</span>
                </button>
              )}
            </div>
          )}

          {/* Track List */}
          <ScrollArea className="max-h-56 px-1">
            <div className="overflow-y-auto p-1">
              {!activePlaylist || activePlaylist.medias.length === 0 ? (
                <div className="px-2.5 py-4 text-center text-[11px] text-white/55">
                  No tracks in playlist. Add media files below to start queuing.
                </div>
              ) : (
                activePlaylist.medias.map((track, index) => {
                  const isActive =
                    currentNorm !== null &&
                    normalizeMediaPathForCompare(track.filepath) ===
                      currentNorm;
                  return (
                    <PlaylistTrackRow
                      key={`${track.filepath}-${index}`}
                      track={track}
                      index={index}
                      total={activePlaylist.medias.length}
                      isActive={isActive}
                      onPlay={() => {
                        onPlayTrack(track);
                        onCloseMenu();
                      }}
                      onMoveUp={() => onMoveTrack(index, -1)}
                      onMoveDown={() => onMoveTrack(index, 1)}
                      onRemove={() => onRemoveTrack(track.filepath)}
                    />
                  );
                })
              )}
            </div>
          </ScrollArea>

          {/* Footer Actions */}
          <div className="flex flex-col gap-0.5 border-t border-white/10 p-1">
            <button
              type="button"
              onClick={onAddFiles}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              <FilePlus className="h-3.5 w-3.5 text-white/70" />
              <span>Add media files...</span>
            </button>
            {currentMedia && !isCurrentInPlaylist && (
              <button
                type="button"
                onClick={onAddCurrentMedia}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-white/85 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5 text-white/70" />
                <span className="truncate">Add "{currentMedia.title}"</span>
              </button>
            )}
            {activePlaylist &&
              !isSavedPlaylist &&
              activePlaylist.medias.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowListPicker(true);
                    setCreating(true);
                  }}
                  className="text-primary flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-white/10"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Save as named playlist...</span>
                </button>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
