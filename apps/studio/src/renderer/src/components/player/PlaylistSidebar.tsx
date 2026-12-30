import { cn } from "@ytd/ui/lib/utils";
import { AlertTriangle, ListMusic, Trash2, X } from "lucide-react";

import {
  type MediaPayload,
  normalizeMediaPathForCompare,
  type PlayerMediaPlaylist,
  type PlayerMediaState,
} from "@ytd/shared";

import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";
import { ScrollArea } from "@ytd/ui/components/scroll-area";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@ytd/ui/components/sidebar";

export interface PlaylistSidebarTriggerProps {
  activePlaylist: PlayerMediaPlaylist | null;
  currentMedia: PlayerMediaState | null;
  isPlayerFullscreen?: boolean;
  showHud?: boolean;
}

export interface PlaylistSidebarProps extends PlaylistSidebarTriggerProps {
  overlayTitleBar?: boolean;
  onPlayTrack: (track: MediaPayload) => void;
}

export interface PlaylistSidebarItemProps {
  track: MediaPayload;
  index: number;
  isActive: boolean;
  onPlay: () => void;
}

export function PlaylistSidebarTrigger({
  activePlaylist,
  currentMedia,
}: PlaylistSidebarTriggerProps) {
  const { toggleSidebar } = useSidebar();

  if (!activePlaylist || !currentMedia) return null;
  if (currentMedia.mode === "audio") return null;

  return (
    <Button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        toggleSidebar();
      }}
      aria-label="Toggle playlist sidebar"
      className="pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
    >
      <ListMusic className="size-3.5" />
    </Button>
  );
}

export function PlaylistSidebar({
  activePlaylist,
  currentMedia,
  isPlayerFullscreen,
  overlayTitleBar = false,
  onPlayTrack,
}: PlaylistSidebarProps) {
  const { open, setOpen } = useSidebar();

  if (!activePlaylist || !currentMedia || currentMedia.mode === "audio") {
    return null;
  }

  const currentNorm = normalizeMediaPathForCompare(currentMedia.filePath);

  return (
    <div
      className={cn(
        "relative z-10 h-full shrink-0 self-stretch overflow-hidden bg-zinc-950 text-white transition-[width,opacity] duration-200 ease-out",
        open
          ? "w-96 border-l border-white/10 opacity-100"
          : "pointer-events-none w-0 border-l-0 opacity-0",
      )}
    >
      <Sidebar
        side="right"
        collapsible="none"
        className="h-full w-96 bg-transparent text-white"
      >
        {overlayTitleBar && !isPlayerFullscreen && (
          <div className="app-drag h-9 shrink-0" aria-hidden="true" />
        )}
        <SidebarHeader className="flex flex-row items-center justify-between border-b border-white/10 px-4 py-3">
          <span className="flex items-center justify-center gap-2 truncate text-sm font-medium text-white">
            <ListMusic className="size-5" />
            {activePlaylist.label}
          </span>
          <div className="flex items-center justify-center gap-1">
            <Badge variant="secondary">{activePlaylist.medias.length}</Badge>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
              aria-label="Close playlist sidebar"
              className="text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </Button>
          </div>
        </SidebarHeader>
        <SidebarContent className="min-h-0 flex-1 overflow-hidden p-0">
          <ScrollArea className="h-full">
            <div className="flex flex-col gap-1 p-2">
              <SidebarMenu>
                {activePlaylist.medias.map((track, index) => {
                  const isActive =
                    currentNorm !== null &&
                    normalizeMediaPathForCompare(track.filepath) ===
                      currentNorm;
                  return (
                    <PlaylistSidebarItem
                      key={track.filepath}
                      track={track}
                      index={index}
                      isActive={isActive}
                      onPlay={() => onPlayTrack(track)}
                    />
                  );
                })}
              </SidebarMenu>
            </div>
          </ScrollArea>
        </SidebarContent>
      </Sidebar>
    </div>
  );
}

export function PlaylistSidebarItem({
  track,
  index,
  isActive,
  onPlay,
}: PlaylistSidebarItemProps) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={isActive}
        disabled={track.missing}
        title={track.missing ? `Missing file: ${track.filepath}` : track.title}
        className={cn("group", track.missing && "opacity-55")}
        onClick={onPlay}
      >
        <span
          className={cn(
            "group-hover:text-primary w-4 shrink-0 text-right text-white/50",
            isActive && "text-green-400",
          )}
        >
          {track.missing ? (
            <AlertTriangle className="ml-auto size-3.5 text-amber-400" />
          ) : (
            index + 1
          )}
        </span>
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            track.missing && "line-through decoration-white/30",
          )}
        >
          {track.title}
        </span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
