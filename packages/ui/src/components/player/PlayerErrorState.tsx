import { AlertTriangle, ExternalLink, FolderOpen } from 'lucide-react'
import type { PlayerMediaState } from '@ytd/shared'
import { Button } from '../button'

interface PlayerErrorStateProps {
  media: PlayerMediaState
  playbackError: string | null
  onOpenExternal: (filePath: string) => void
  onShowInFolder: (filePath: string) => void
  onClose: () => void
}

export function PlayerErrorState({
  media,
  playbackError,
  onOpenExternal,
  onShowInFolder,
  onClose
}: PlayerErrorStateProps) {
  return (
    <div className="mx-6 flex max-w-md flex-col items-center rounded-xl border bg-card p-6 text-center shadow-lg">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="text-sm font-semibold text-foreground">
        {!media.exists
          ? 'Media file not found'
          : 'Unable to play this file in the built-in player'}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {!media.exists
          ? 'The file may have been moved, renamed, or deleted.'
          : (playbackError ??
            'This codec or container format may not be supported by the built-in player.')}
      </p>
      <p className="mt-3 w-full rounded-md bg-muted px-2.5 py-1.5 font-mono text-[11px] break-all text-muted-foreground select-text">
        {media.filePath}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {media.exists && (
          <Button type="button" size="sm" onClick={() => onOpenExternal(media.filePath)}>
            <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
            Open in External Player
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onShowInFolder(media.filePath)}
        >
          <FolderOpen className="mr-1.5 h-3.5 w-3.5" />
          Show in Folder
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  )
}
