import { FilePlus, Film, ListMusic } from "lucide-react";

import type { PlayerMediaPlaylist } from "@ytd/shared";

import { Button } from "@ytd/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@ytd/ui/components/dropdown-menu";

interface PlayerEmptyStateProps {
  onOpenMedia: () => void;
  playlists: readonly PlayerMediaPlaylist[];
  onSelectPlaylist: (playlist: PlayerMediaPlaylist) => void;
}

export function PlayerEmptyState({
  onOpenMedia,
  playlists,
  onSelectPlaylist,
}: PlayerEmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <Film className="text-muted-foreground/40 h-10 w-10" />
      <div>
        <p className="text-sm font-medium">Your player is ready</p>
        <p className="text-muted-foreground mt-1 text-xs">
          Open a video or audio file to start playback.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" onClick={onOpenMedia}>
          <FilePlus className="mr-1.5 h-3.5 w-3.5" />
          Open media
        </Button>
        {playlists.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button type="button" size="sm" variant="outline" />}
            >
              <ListMusic className="mr-1.5 h-3.5 w-3.5" />
              Open playlist
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="center"
              className="max-h-64 w-56 overflow-y-auto"
            >
              {playlists.map((playlist) => (
                <DropdownMenuItem
                  key={playlist.id}
                  onClick={() => onSelectPlaylist(playlist)}
                  disabled={playlist.medias.length === 0}
                >
                  <span className="truncate">{playlist.label}</span>
                  <span className="text-muted-foreground ml-auto pl-2 text-xs">
                    {playlist.medias.length}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}
