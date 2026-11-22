import { useState } from 'react'
import { FolderOpen, Play, RotateCcw, Square, Terminal, Trash2, Film, Music } from 'lucide-react'
import type { DownloadItem } from '@yt-dlp-app/shared'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'

interface DownloadCardProps {
  item: DownloadItem
  onCancel: (id: string) => void
  onRetry: (item: DownloadItem) => void
  onRemove: (id: string) => void
}

export function DownloadCard({ item, onCancel, onRetry, onRemove }: DownloadCardProps) {
  const [showLogs, setShowLogs] = useState(false)

  const isActive = item.status === 'downloading' || item.status === 'post-processing'

  const statusBadge = () => {
    switch (item.status) {
      case 'queued':
        return <Badge variant="secondary">Queued</Badge>
      case 'downloading':
        return <Badge variant="default">Downloading {item.progress.toFixed(1)}%</Badge>
      case 'post-processing':
        return <Badge variant="warning">Processing</Badge>
      case 'completed':
        return <Badge variant="success">Completed</Badge>
      case 'cancelled':
        return <Badge variant="secondary">Cancelled</Badge>
      case 'error':
        return <Badge variant="destructive">Failed</Badge>
    }
  }

  const formatSummary =
    item.options.mode === 'audio'
      ? `${item.options.audioFormat.toUpperCase()} Audio`
      : `${item.options.videoQuality === 'best' ? 'Best' : `${item.options.videoQuality}p`} ${item.options.videoFormat.toUpperCase()}`

  return (
    <div className="rounded-xl border bg-card p-4 transition-colors">
      <div className="flex items-start gap-3.5">
        <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-muted flex items-center justify-center">
          {item.thumbnail ? (
            <img src={item.thumbnail} alt={item.title} className="h-full w-full object-cover" />
          ) : item.options.mode === 'audio' ? (
            <Music className="h-6 w-6 text-muted-foreground" />
          ) : (
            <Film className="h-6 w-6 text-muted-foreground" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-medium text-sm leading-snug">{item.title}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{item.uploader}</span>
                <span>•</span>
                <span>{formatSummary}</span>
                {item.totalSize && (
                  <>
                    <span>•</span>
                    <span>{item.totalSize}</span>
                  </>
                )}
              </div>
            </div>
            <div className="shrink-0">{statusBadge()}</div>
          </div>

          {(isActive || item.status === 'completed') && (
            <div className="space-y-1">
              <Progress value={item.progress} className="h-1.5" />
              {isActive && (
                <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
                  <span>{item.speed || 'Starting...'}</span>
                  <span>{item.eta ? `ETA ${item.eta}` : ''}</span>
                </div>
              )}
            </div>
          )}

          {item.error && (
            <p className="text-xs text-destructive bg-destructive/10 rounded-md px-2.5 py-1.5 font-mono break-all">
              {item.error}
            </p>
          )}

          <div className="flex items-center justify-between pt-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground"
              onClick={() => setShowLogs((prev) => !prev)}
            >
              <Terminal className="h-3.5 w-3.5 mr-1" />
              {showLogs ? 'Hide Logs' : 'Logs'}
            </Button>

            <div className="flex items-center gap-1.5">
              {isActive && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => onCancel(item.id)}
                >
                  <Square className="h-3 w-3 mr-1" />
                  Stop
                </Button>
              )}

              {item.status === 'completed' && item.filePath && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-xs"
                    onClick={() => window.api.openPath(item.filePath!)}
                  >
                    <Play className="h-3 w-3 mr-1" />
                    Play
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-xs"
                    onClick={() => window.api.showInFolder(item.filePath!)}
                  >
                    <FolderOpen className="h-3 w-3 mr-1" />
                    Folder
                  </Button>
                </>
              )}

              {item.status === 'completed' && !item.filePath && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => window.api.openPath(item.outputDir)}
                >
                  <FolderOpen className="h-3 w-3 mr-1" />
                  Open Folder
                </Button>
              )}

              {(item.status === 'error' || item.status === 'cancelled') && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => onRetry(item)}
                >
                  <RotateCcw className="h-3 w-3 mr-1" />
                  Retry
                </Button>
              )}

              {!isActive && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  onClick={() => onRemove(item.id)}
                  title="Remove from list"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>

          {showLogs && (
            <div className="mt-2 max-h-36 overflow-y-auto rounded-md bg-muted/60 p-2.5 font-mono text-[11px] text-muted-foreground space-y-0.5">
              {item.logs.length === 0 ? (
                <span>No logs yet.</span>
              ) : (
                item.logs.map((line, idx) => (
                  <div key={idx} className="break-all">
                    {line}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
