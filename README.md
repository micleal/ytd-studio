# YTD Studio Monorepo

YTD Studio is a desktop application for managing downloads with [yt-dlp](https://github.com/yt-dlp/yt-dlp). This repository is a **pnpm and Turborepo monorepo**: it keeps the related Electron apps, shared code, and tooling in one workspace so they can reuse dependencies and be built together.

The desktop apps use Electron, electron-vite, React, and TypeScript. Download and media processing are provided by external tools such as yt-dlp and FFmpeg.

## What is in this repository?

| Project               | Location          | Purpose                                                                                                                                                                               |
| --------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **YTD Studio**        | `apps/studio`     | Main app for preparing and managing yt-dlp downloads. It includes download options and queues, history, settings, and an in-app media player. This is the primary app for most users. |
| **YTD Player**        | `apps/player`     | Standalone media player for local audio and video, with subtitle and playlist support. It is an alpha companion app and is not the main download interface.                           |
| **YTD Studio Remote** | `apps/android`    | Android companion for pairing with Studio, managing downloads, and streaming completed media.                                                                                         |
| **Shared logic**      | `packages/shared` | Types, schemas, and media/player logic shared by apps.                                                                                                                                |
| **Shared UI**         | `packages/ui`     | Reusable React components, player UI, and styles.                                                                                                                                     |
| **Tooling**           | `tooling/*`       | Shared TypeScript, lint, formatting, and Tailwind configuration.                                                                                                                      |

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
pnpm dev:android
```

Or run the workspace's development tasks together:

```sh
pnpm dev
```

## Build and package

Build app code:

```sh
pnpm build                 # all workspace build tasks
pnpm build:studio
pnpm build:player
pnpm build:android
```

Package an app for the current/default electron-builder target, or choose a platform:

```sh
pnpm package:studio
pnpm package:studio:win
pnpm package:studio:mac
pnpm package:studio:linux
```

Equivalent `package:player` and `package:player:win|mac|linux` scripts are available. `package:studio:dir` and `package:player:dir` create an unpacked directory for local inspection. Output goes under the root `dist/` directory. Packaging depends on the host OS and electron-builder's platform tooling; for reliable release artifacts, build each target on a supported host/CI runner.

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
  player/     Standalone media player (alpha)
  studio/     Main download manager and built-in player
packages/
  shared/     Shared app and media logic
  ui/         Shared React components and styles
tooling/      Shared TypeScript, lint, formatting, and CSS config
```

## Security

YTD Studio handles URLs, local media files, optional browser cookies, and external executables. Use trusted download sources and trusted yt-dlp/FFmpeg binaries. Browser-cookie access can expose authenticated session data to yt-dlp; enable it only when needed. Review the [Security Policy](SECURITY.md) for supported versions, reporting channels, and additional details.

Please do not disclose vulnerabilities in public issues. Report them using the private GitHub Security Advisory link in `SECURITY.md` or email `contact@micleal.dev` with a `[SECURITY]` subject.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for the full text. Third-party dependencies and bundled tools may have separate licenses; review those terms before redistribution.

## Contributing

Keep changes scoped to the relevant app or shared package, follow the repository's `AGENTS.md` guidance, and run the applicable typecheck, lint, and format checks before opening a change. Please include the target operating system when reporting build or packaging issues.

# Android bridge (local network)

YTD Studio starts a token-protected HTTP API on port `47831`, bound to the local network. On first launch, open the app's user data directory and read `remote-control.json` for the host address and bearer token. The token stays the same on later launches. Keep it private; anyone with it can start and cancel downloads and stream completed files. Set `YTD_REMOTE_PORT` before launching Studio to use another port.

All API calls except the health check require `Authorization: Bearer <token>`.

- `GET /api/health` reports API availability.
- `GET /api/downloads` returns download status and `mediaUrl` for completed items.
- `POST /api/downloads` accepts the Studio `StartDownloadPayload` JSON shape (`id`, `url`, `options`, with optional `title`, `thumbnail`, `uploader`, and `createdAt`).
- `POST /api/downloads/{id}/cancel` cancels an active download.
- `GET /api/media/{id}` streams a completed file and supports HTTP byte ranges for seeking.

Connect the Android device to the same network as the Studio computer and use the host and port from `remote-control.json`.

## Android companion

The React Native app in `apps/android` uses Expo and NativeWind. Start Studio and the Android development server on the same network:

```sh
pnpm install
pnpm dev:android
```

`pnpm dev:android` starts Expo in LAN mode, which makes the development server reachable from a phone on your Wi-Fi. Open the displayed QR code in Expo Go on an Android device. To launch directly in an Android emulator, start an emulator first, then run `pnpm --filter @ytd/android android`. In Studio, open **Settings → Remote access** and scan the pairing QR code. If the QR code is unavailable, paste its JSON payload into the manual pairing field. The payload must be `{ "type": "ytd-studio-pairing", "version": 1, "baseUrl": "http://<studio-host>:47831", "token": "<bearer-token>" }`. Keep the token private. The device and computer must share a local network; allow inbound connections to the configured port in the computer firewall.

The app refreshes download status every 2.5 seconds, can start video downloads using Studio's default output folder and cancel active downloads, and plays completed audio or video with native controls. The native media player sends authenticated requests directly to Studio; its HTTP byte-range support enables seeking without downloading the whole file first. Android cleartext HTTP is enabled for the local-network bridge.

Use `pnpm --filter @ytd/android typecheck` to typecheck the app, or `pnpm build:android` to export its Android JavaScript bundle. Building an installable APK locally requires the Android SDK and can be done through Expo's EAS Build workflow.

## [TODO](./TODO.md)

A Task todo list
