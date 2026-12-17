import { FilePlus, Film, ListMusic } from 'lucide-react'
import type { PlayerMediaPlaylist } from '@ytd/shared'
import { Button } from '../button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '../dropdown-menu'

interface PlayerEmptyStateProps {
  onOpenMedia: () => void
  playlists: readonly PlayerMediaPlaylist[]
  onSelectPlaylist: (playlist: PlayerMediaPlaylist) => void
}

export function PlayerEmptyState({
  onOpenMedia,
  playlists,
  onSelectPlaylist
}: PlayerEmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <Film className="h-10 w-10 text-muted-foreground/40" />
      <div>
        <p className="text-sm font-medium">Your player is ready</p>
        <p className="mt-1 text-xs text-muted-foreground">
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
            <DropdownMenuContent align="center" className="max-h-64 w-56 overflow-y-auto">
              {playlists.map((playlist) => (
                <DropdownMenuItem
                  key={playlist.id}
                  onSelect={() => onSelectPlaylist(playlist)}
                  disabled={playlist.medias.length === 0}
                >
                  <span className="truncate">{playlist.label}</span>
                  <span className="ml-auto pl-2 text-xs text-muted-foreground">
                    {playlist.medias.length}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  )
}
