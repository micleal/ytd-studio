# YTD Studio Monorepo

YTD Studio is a desktop application for managing downloads with [yt-dlp](https://github.com/yt-dlp/yt-dlp). This repository is a **pnpm and Turborepo monorepo**: it keeps the related Electron apps, shared code, and tooling in one workspace so they can reuse dependencies and be built together.

The desktop apps use Electron, electron-vite, React, and TypeScript. Download and media processing are provided by external tools such as yt-dlp and FFmpeg.

## What is in this repository?

| Project | Location | Purpose |
| --- | --- | --- |
| **YTD Studio** | `apps/studio` | Main app for preparing and managing yt-dlp downloads. It includes download options and queues, history, settings, and an in-app media player. This is the primary app for most users. |
| **YTD Player** | `apps/player` | Standalone media player for local audio and video, with subtitle and playlist support. It is an alpha companion app and is not the main download interface. |
| **YTD Installer** | `apps/installer` | Windows installer experience used to install a packaged YTD app. It is built with the selected app's installer executable and configuration. It is not a general-purpose installer for arbitrary software. |
| **Shared logic** | `packages/shared` | Types, schemas, and media/player logic shared by apps. |
| **Shared UI** | `packages/ui` | Reusable React components, player UI, and styles. |
| **Tooling** | `tooling/*` | Shared TypeScript, lint, formatting, and Tailwind configuration. |
| **Build scripts** | `scripts` | Helpers for assembling app-specific Windows installers. |

## Requirements

- Node.js **26.15.0** (see the root `package.json` `engines` field).
- pnpm **12.29.0**. Corepack can activate the pinned version with `corepack enable` and `corepack prepare pnpm@12.29.0 --activate`.
- Git and a supported desktop environment for the app you are developing.

Install workspace dependencies from the repository root:

```sh
pnpm install
```

Studio invokes yt-dlp and FFmpeg for download and media operations. Make those tools available as expected by the app, or configure trusted executable paths in Studio settings. The repository does not document a single bundled-tool setup for every development environment.

## Development

Run one app from the root:

```sh
pnpm dev:studio
pnpm dev:player
pnpm dev:installer
```

Or run the workspace's development tasks together:

```sh
pnpm dev
```

The installer UI expects installer resources (`apps/installer/resources/Setup.exe` and `app-config.json`) for the target app. To generate a configured Windows installer, use the build commands below.

## Build and package

Build app code without creating installers:

```sh
pnpm build                 # all workspace build tasks
pnpm build:studio
pnpm build:player
pnpm build:installer
```

Package an app for the current/default electron-builder target, or choose a platform:

```sh
pnpm package:studio
pnpm package:studio:win
pnpm package:studio:mac
pnpm package:studio:linux
```

Equivalent `package:player` and `package:player:win|mac|linux` scripts are available. `package:studio:dir` and `package:player:dir` create an unpacked directory for local inspection. Output goes under the root `dist/` directory. Packaging depends on the host OS and electron-builder's platform tooling; for reliable release artifacts, build each target on a supported host/CI runner.

The root `build:installer` command builds Windows installers for both Studio and Player and then wraps each in the custom installer app. To build one:

```sh
pnpm build:installer:studio
pnpm build:installer:player
```

These scripts run `scripts/build-installer.ts`, which first builds the target app's Windows NSIS installer, copies it into `apps/installer/resources/Setup.exe`, writes the matching `app-config.json`, then packages the custom installer as a portable Windows executable. This flow requires Windows packaging support and writes generated artifacts into `dist/` and `apps/installer/resources/`.

## Quality checks

```sh
pnpm typecheck       # typecheck all configured workspace packages
pnpm lint            # Oxlint across the repository
pnpm format:check    # check formatting with Oxfmt
pnpm format          # apply formatting
```

There is no root test script currently configured. Individual packages may add tests in the future; check the relevant app's `package.json` for current scripts.

## Repository layout

```text
apps/
  installer/  Custom Windows installer interface
  player/     Standalone media player (alpha)
  studio/     Main download manager and built-in player
packages/
  shared/     Shared app and media logic
  ui/         Shared React components and styles
tooling/      Shared TypeScript, lint, formatting, and CSS config
scripts/      Installer build helpers
```

## Security

YTD Studio handles URLs, local media files, optional browser cookies, and external executables. Use trusted download sources and trusted yt-dlp/FFmpeg binaries. Browser-cookie access can expose authenticated session data to yt-dlp; enable it only when needed. Review the [Security Policy](SECURITY.md) for supported versions, reporting channels, and additional details.

Please do not disclose vulnerabilities in public issues. Report them using the private GitHub Security Advisory link in `SECURITY.md` or email `contact@micleal.dev` with a `[SECURITY]` subject.

## License

App package manifests currently declare MIT, but the repository does not include a root `LICENSE` file. Check the applicable source and third-party dependency licenses before redistributing. The license statement in package metadata alone is not a substitute for the missing repository license text.

## Contributing

Keep changes scoped to the relevant app or shared package, follow the repository's `AGENTS.md` guidance, and run the applicable typecheck, lint, and format checks before opening a change. Please include the target operating system when reporting build or packaging issues.
