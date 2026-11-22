import { useState } from 'react'
import { FolderOpen, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react'
import type { AppSettings, BinaryStatus, CookiesBrowser, ThemeMode } from '@yt-dlp-app/shared'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Combobox, type ComboboxOption } from '@/components/ui/combobox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

const BROWSER_COOKIE_OPTIONS: ComboboxOption[] = [
  { value: 'none', label: 'None (do not use browser cookies)' },
  { value: 'chrome', label: 'Google Chrome' },
  { value: 'edge', label: 'Microsoft Edge' },
  { value: 'firefox', label: 'Mozilla Firefox' },
  { value: 'brave', label: 'Brave' },
  { value: 'opera', label: 'Opera' },
  { value: 'vivaldi', label: 'Vivaldi' },
  { value: 'chromium', label: 'Chromium' },
  { value: 'safari', label: 'Safari' },
  { value: 'whale', label: 'Naver Whale' }
]

interface SettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  settings: AppSettings
  binaryStatus: BinaryStatus | null
  onSave: (next: Partial<AppSettings>) => Promise<void>
  onRecheckBinaries: () => Promise<void>
}

export function SettingsDialog({
  open,
  onOpenChange,
  settings,
  binaryStatus,
  onSave,
  onRecheckBinaries
}: SettingsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>
            Configure your default download folder, binary paths, and appearance.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <SettingsForm
            settings={settings}
            binaryStatus={binaryStatus}
            onSave={onSave}
            onRecheckBinaries={onRecheckBinaries}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

interface SettingsFormProps {
  settings: AppSettings
  binaryStatus: BinaryStatus | null
  onSave: (next: Partial<AppSettings>) => Promise<void>
  onRecheckBinaries: () => Promise<void>
  onClose: () => void
}

function SettingsForm({
  settings,
  binaryStatus,
  onSave,
  onRecheckBinaries,
  onClose
}: SettingsFormProps) {
  const [outputDir, setOutputDir] = useState(settings.outputDir)
  const [ytDlpPath, setYtDlpPath] = useState(settings.ytDlpPath)
  const [ffmpegPath, setFfmpegPath] = useState(settings.ffmpegPath)
  const [cookiesFromBrowser, setCookiesFromBrowser] = useState<CookiesBrowser>(
    settings.cookiesFromBrowser
  )
  const [theme, setTheme] = useState<ThemeMode>(settings.theme)
  const [checking, setChecking] = useState(false)

  const handleBrowse = async () => {
    const dir = await window.api.selectDirectory()
    if (dir) setOutputDir(dir)
  }

  const handleSave = async () => {
    await onSave({ outputDir, ytDlpPath, ffmpegPath, cookiesFromBrowser, theme })
    onClose()
  }

  const handleRecheck = async () => {
    setChecking(true)
    try {
      await onSave({ ytDlpPath, ffmpegPath })
      await onRecheckBinaries()
    } finally {
      setChecking(false)
    }
  }

  return (
    <>
      <div className="space-y-4 py-2">
        <div className="space-y-2">
          <Label htmlFor="output-dir">Default Download Folder</Label>
          <div className="flex gap-2">
            <Input
              id="output-dir"
              value={outputDir}
              onChange={(e) => setOutputDir(e.target.value)}
              placeholder="C:\Users\...\Downloads"
            />
            <Button type="button" variant="outline" size="icon" onClick={handleBrowse}>
              <FolderOpen className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="ytdlp-path">yt-dlp Executable</Label>
          <Input
            id="ytdlp-path"
            value={ytDlpPath}
            onChange={(e) => setYtDlpPath(e.target.value)}
            placeholder="yt-dlp"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ffmpeg-path">FFmpeg Executable</Label>
          <Input
            id="ffmpeg-path"
            value={ffmpegPath}
            onChange={(e) => setFfmpegPath(e.target.value)}
            placeholder="ffmpeg"
          />
        </div>

        <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium text-foreground">Dependency Status</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={handleRecheck}
              disabled={checking}
            >
              <RefreshCw className={`h-3 w-3 mr-1 ${checking ? 'animate-spin' : ''}`} />
              Re-check
            </Button>
          </div>
          <div className="flex items-center gap-2">
            {binaryStatus?.ytDlpAvailable ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
            )}
            <span className="text-muted-foreground">
              yt-dlp:{' '}
              <span className="text-foreground font-mono">
                {binaryStatus?.ytDlpAvailable ? binaryStatus.ytDlpVersion : 'Not found'}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            {binaryStatus?.ffmpegAvailable ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            )}
            <span className="text-muted-foreground">
              FFmpeg:{' '}
              <span className="text-foreground font-mono">
                {binaryStatus?.ffmpegAvailable
                  ? binaryStatus.ffmpegVersion
                  : 'Not found (needed for merging/audio)'}
              </span>
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="cookies-browser">Browser Cookies</Label>
          <Combobox
            id="cookies-browser"
            options={BROWSER_COOKIE_OPTIONS}
            value={cookiesFromBrowser}
            onValueChange={(v) => setCookiesFromBrowser(v as CookiesBrowser)}
            placeholder="Select a browser..."
            searchPlaceholder="Search browser..."
            emptyText="No matching browser."
          />
          <p className="text-[11px] text-muted-foreground">
            Passes <code className="font-mono">--cookies-from-browser</code> to yt-dlp for
            age-restricted or login-protected videos.
          </p>
        </div>

        <div className="space-y-2">
          <Label>Theme</Label>
          <Select value={theme} onValueChange={(v) => setTheme(v as ThemeMode)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="dark">Dark</SelectItem>
              <SelectItem value="light">Light</SelectItem>
              <SelectItem value="system">System</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={handleSave}>Save Changes</Button>
      </div>
    </>
  )
}
