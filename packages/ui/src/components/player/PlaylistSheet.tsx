import { ListMusic, X } from "lucide-react";
import {
  type MediaPayload,
  normalizeMediaPathForCompare,
  type PlayerMediaPlaylist,
  type PlayerMediaState,
} from "@ytd/shared";
import { cn } from "cn";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  useSidebar,
} from "../sidebar";
import { Button } from "../button";
import { ScrollArea } from "../scroll-area";

export interface PlaylistSheetProps {
  activePlaylist: PlayerMediaPlaylist | null;
  currentMedia: PlayerMediaState | null;
  isPlayerFullscreen?: boolean;
  showHud?: boolean;
}

export interface PlaylistSheetItemProps {
  track: MediaPayload;
  index: number;
  isActive: boolean;
}

export function PlaylistSheet({
  activePlaylist,
  currentMedia,
}: PlaylistSheetProps) {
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
}: PlaylistSheetProps) {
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
        <SidebarHeader className="flex flex-row items-center justify-between border-b border-white/10 px-4 py-3">
          <span className="truncate text-sm font-medium text-white">
            {activePlaylist.label}
          </span>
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
        </SidebarHeader>
        <SidebarContent className="min-h-0 flex-1 overflow-hidden p-0">
          <ScrollArea className="h-full">
            <div className="flex flex-col gap-1 p-2">
              {activePlaylist.medias.map((track, index) => {
                const isActive =
                  currentNorm !== null &&
                  normalizeMediaPathForCompare(track.filepath) === currentNorm;
                return (
                  <PlaylistSheetItem
                    key={track.filepath}
                    track={track}
                    index={index}
                    isActive={isActive}
                  />
                );
              })}
            </div>
          </ScrollArea>
        </SidebarContent>
      </Sidebar>
    </div>
  );
}

export function PlaylistSheetItem({
  track,
  index,
  isActive,
}: PlaylistSheetItemProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md px-2.5 py-2 text-xs transition-colors",
        isActive
          ? "bg-white/15 font-medium text-white"
          : "text-white/75 hover:bg-white/10 hover:text-white",
      )}
    >
      <span className="w-4 shrink-0 text-right text-white/50">
        {index + 1}
      </span>
      <span className="min-w-0 flex-1 truncate">{track.title}</span>
    </div>
  );
}
