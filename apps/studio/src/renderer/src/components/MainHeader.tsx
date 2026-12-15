import { AlertTriangle, CheckCircle2, Download, Film, Settings } from 'lucide-react'
import type { BinaryStatus } from '@ytd/shared'
import { Badge } from '@ytd/ui/components/badge'
import { Button } from '@ytd/ui/components/button'

interface MainHeaderProps {
  binaryStatus: BinaryStatus | null
  onOpenMedia: () => void
  onOpenSettings: () => void
}

export function MainHeader({ binaryStatus, onOpenMedia, onOpenSettings }: MainHeaderProps) {
  return (
    <header className="shrink-0 z-20 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${import.meta.env.DEV ? 'bg-sky-400' : 'bg-primary'} text-primary-foreground shadow-xs`}
          >
            <Download className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight leading-none">YTD Studio</h1>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Simple downloads with terminal-style logs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onOpenMedia}>
            <Film className="h-4 w-4 mr-1.5" />
            Open File
          </Button>
          {binaryStatus && (
            <div className="hidden sm:flex items-center gap-1.5 mr-1">
              <Badge variant={binaryStatus.ytDlpAvailable ? 'success' : 'destructive'}>
                {binaryStatus.ytDlpAvailable ? (
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                ) : (
                  <AlertTriangle className="h-3 w-3 mr-1" />
                )}
                yt-dlp
              </Badge>
              <Badge variant={binaryStatus.ffmpegAvailable ? 'success' : 'warning'}>
                {binaryStatus.ffmpegAvailable ? (
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                ) : (
                  <AlertTriangle className="h-3 w-3 mr-1" />
                )}
                FFmpeg
              </Badge>
            </div>
          )}

          <Button variant="outline" size="sm" onClick={onOpenSettings}>
            <Settings className="h-4 w-4 mr-1.5" />
            Settings
          </Button>
        </div>
      </div>
    </header>
  )
}
