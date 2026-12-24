# YTD Studio

YTD Studio is a minimal, user-friendly desktop GUI for downloading videos from many sites. It uses [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFmpeg](https://ffmpeg.org/) under the hood and includes a built-in web player, so users can watch downloads without an external app.

## Project Overview

- **Type:** Monorepo. Mostly apps is an Electron app built with `electron-vite`, the android app UI is React Native.
- **Main app:** `apps/studio`
- **Shared configs:**
  - `tooling/typescript`: shared `tsconfig` bases (`base.json`, `compiled-package.json`, `react.json`, `nextjs.json`)
  - `tooling/oxlint`: shared Oxlint configs (`base.ts`, `react.ts`, `nextjs.ts`, `vite.ts`)
- **Language:** TypeScript 7

## Project Structure

- `renderer/src/windows/`: application windows (one file per window)
- `renderer/src/components/`: reusable UI components

> Note: Paths above are relative to the app root (e.g. `apps/studio`). Adjust if the layout changes.

## Coding Guidelines

### Components

1. **Naming:** Use PascalCase for component files and names. Example: `NativePlayer.tsx`.
2. **Keep components atomic:** Split UI into small, focused components. Do not build a whole window or screen as one large function.
3. **ShadcnUI:** We use Shadcn UI as a base, never use BaseUI as base component, search in the shadcnUI first

### Windows

1. **Location:** Windows live in `renderer/src/windows/`.
2. **Naming:** Window components must end with `Window`. Example: `PlayerWindow.tsx`.

### Imports

1. **Type-only imports:** Use `import type` for anything that is only a type.

   ```ts
   import type { VideoInfo } from "./types";
   ```

2. **Node.js built-ins:** Always use the `node:` prefix.

   ```ts
   import fs from "node:fs";
   ```

### Styling

1. **Tailwind CSS:** Use Tailwind's canonical utility classes. Avoid arbitrary values and custom CSS when a utility exists.

### Dependencies and APIs

1. **Avoid deprecated APIs:** Do not use deprecated code. Make an exception only when removing it would require a large restructuring, and leave a comment explaining why.

## Configuration Rules

- **TypeScript:** Apps must extend the shared configs in `tooling/typescript` instead of defining their own options. Keep per-app `tsconfig*.json` files minimal (only paths, `include` and `references`).
- **Linting:** Use the shared configs in `tooling/oxlint`. Do not duplicate rules in individual apps.

## Notes for AI Agents

- Follow the guidelines above in all new and modified code.
- Before creating a new component, check whether a similar one already exists.
- Match the style of the surrounding code when editing existing files.
- Do not edit shared configs in `tooling/` unless the task asks for it.
- Remember quality choices made during the task, such as established patterns, naming, formatting, accessibility, and error-handling decisions. Apply them consistently in later edits and related tasks instead of making the user repeat them.
- After code changes in a package, run its lint and typecheck (skip for docs-only edits). Fix failures before reporting done, or note blockers if you can't.
