import { FilePlus, Film } from 'lucide-react'
import { Button } from '../button'

interface PlayerEmptyStateProps {
  onOpenMedia: () => void
}

export function PlayerEmptyState({ onOpenMedia }: PlayerEmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <Film className="h-10 w-10 text-muted-foreground/40" />
      <div>
        <p className="text-sm font-medium">Your player is ready</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Open a video or audio file to start playback.
        </p>
      </div>
      <Button type="button" size="sm" onClick={onOpenMedia}>
        <FilePlus className="mr-1.5 h-3.5 w-3.5" />
        Open media
      </Button>
    </div>
  )
}
