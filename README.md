# YTD Monorepo

A minimal, user-friendly desktop GUI for downloading videos using [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFmpeg](https://ffmpeg.org/), built as an Electron monorepo with `electron-vite`, React, TypeScript, Tailwind CSS, and shadcn/ui.

## Apps

| App | Path | Status | Description |
| --- | --- | --- | --- |
| **YTD Studio** | `apps/studio` | Active | Main desktop GUI for downloading videos with a built-in web player. |
| **YTD Installer** | `apps/installer` | Active | Custom frameless Electron installer interface for packaging and installing YTD apps. |
| **YTD Player** | `apps/player` | **Deprecated** | Standalone media player app (deprecated — no longer actively developed). |

## Common Commands

### Installer (`apps/installer`)

```powershell
# Run in dev mode
pnpm --filter @ytd/installer dev

# Typecheck
pnpm --filter @ytd/installer typecheck

# Build (electron-vite)
pnpm --filter @ytd/installer build

# Package portable Windows executable
pnpm --filter @ytd/installer package:win

# Package (default electron-builder target)
pnpm --filter @ytd/installer package
```
