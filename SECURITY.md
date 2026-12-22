# Security Policy

## Supported Versions

YTD Studio (and the companion `@ytd/player` and `@ytd/installer` apps in this monorepo) is currently in beta. Security updates are applied to the latest release on the default branch.

| Version | Supported |
| ------- | --------- |
| `0.8.x` (latest beta) | :white_check_mark: |
| `< 0.8.0` | :x: |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

Instead, report them privately using one of the following channels:

1. **GitHub Security Advisories (preferred):** [Open a private security advisory](https://github.com/micleal/yt-dlp-app/security/advisories/new).
2. **Email:** Send details to **contact@micleal.dev** with the subject line `[SECURITY] <short summary>`.

### What to Include

To help us reproduce and resolve the issue quickly, please include:

- The affected app or package (`@ytd/studio`, `@ytd/player`, `@ytd/installer`, `@ytd/shared`, or `@ytd/ui`) and version.
- Operating system and version (Windows, macOS, or Linux).
- Step-by-step reproduction instructions or a minimal proof of concept.
- Potential impact and any suggested remediation.

### Response Timeline

- **Acknowledgment:** We aim to acknowledge receipt within **48–72 hours**.
- **Assessment & Updates:** We will evaluate the report and share status updates as we investigate.
- **Resolution:** Confirmed vulnerabilities will be prioritized for a patch release, and we will coordinate public disclosure once a fix is available.

## Scope

### In Scope

- Electron main process, preload scripts, IPC handlers, and custom protocol handlers in `apps/studio`, `apps/player`, and `apps/installer`.
- Shared media, subtitle, playlist, and schema logic in `packages/shared`.
- Build and packaging configurations (including `scripts/installer.nsh` and `electron-builder.yml`).
- Renderer-to-main privilege boundaries, command/argument construction for external binaries, and local file access controls.

### Out of Scope

- Vulnerabilities in upstream third-party tools such as [yt-dlp](https://github.com/yt-dlp/yt-dlp) or [FFmpeg](https://ffmpeg.org/) (please report those directly to their respective maintainers).
- Issues caused solely by running untrusted custom binaries configured via the `ytDlpPath` or `ffmpegPath` settings.
- Abuse of downloaded third-party media content or websites supported by `yt-dlp`.

## Security Considerations for Users

- **Browser cookies:** The optional *Cookies from Browser* setting passes `--cookies-from-browser` to `yt-dlp` using the selected browser profile. Only enable this when needed for authenticated downloads, and be aware that profile paths may appear in download command logs.
- **External binaries:** `yt-dlp` and `ffmpeg` paths are user-configurable. Only point these settings to trusted, official executables.
- **Downloaded media & paths:** The app uses Electron's `contextIsolation: true` and `nodeIntegration: false`, and restricts its custom media protocol to explicitly allowlisted local file paths. Only open or download content from sources you trust.

## Disclosure Policy

We ask that you give us a reasonable opportunity to investigate and release a fix before publicly disclosing any confirmed vulnerability. Once resolved, we will credit reporters in the advisory or release notes unless anonymity is requested.
