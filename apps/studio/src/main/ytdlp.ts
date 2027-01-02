import type { ChildProcess } from "child_process";

import { spawn, execFile } from "child_process";
import { Context, Effect, Layer } from "effect";
import { mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { promisify } from "util";

import type {
  AppSettings,
  BinaryStatus,
  DownloadOptions,
  DownloadProgressEvent,
  VideoMetadata,
} from "@ytd/shared";
import { MetadataFetchError } from "@ytd/shared";

import { resolveCookiesFromBrowserArg } from "./browserCookies";
import { processAudioLyrics } from "./lyrics";
import { SettingsService } from "./settings";

const execFileAsync = promisify(execFile);

const PROGRESS_REGEX =
  /\[download\]\s+(\d+(?:\.\d+)?)%\s+of\s+~?\s*([^\s]+)(?:\s+at\s+(.+?)\s+ETA\s+(.+)|\s+in\s+.+?\s+at\s+(.+))$/i;

const UNKNOWN_SIZE_PROGRESS_REGEX =
  /\[download\]\s+([^\s]+)\s+at\s+(.+?)\s+\((\d{2}:\d{2}(?::\d{2})?)\)$/i;

function readSubtitleTracks(
  value: unknown,
  source: "write" | "generated",
): Array<{ language: string; label: string; source: "write" | "generated" }> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];

  return Object.entries(value).map(([language, rawFormats]) => {
    const firstFormat = Array.isArray(rawFormats) ? rawFormats[0] : undefined;
    const name =
      firstFormat &&
      typeof firstFormat === "object" &&
      "name" in firstFormat &&
      typeof firstFormat.name === "string"
        ? firstFormat.name.trim()
        : "";
    return {
      language,
      label:
        name && name.toLowerCase() !== language.toLowerCase()
          ? `${name} (${language})`
          : language,
      source,
    };
  });
}

function sanitizeFileName(name: string): string {
  return Array.from(name.trim(), (ch) => (ch.charCodeAt(0) < 32 ? "_" : ch))
    .join("")
    .replace(/[<>:"/\\|?*]/g, "_")
    .replace(/[. ]+$/, "")
    .replace(/%/g, "%%");
}

function buildDownloadArgs(
  url: string,
  options: DownloadOptions,
  settings: AppSettings,
  tempDir: string,
): string[] {
  const customName = options.customFileName
    ? sanitizeFileName(options.customFileName)
    : "";
  const outputTemplate = customName
    ? options.downloadPlaylist
      ? `${customName} - %(playlist_index)s.%(ext)s`
      : `${customName}.%(ext)s`
    : "%(title)s.%(ext)s";

  const args: string[] = [
    "--newline",
    "--progress",
    "--no-color",
    ...(settings.ytDlpDebugMode ? ["-v"] : []),
    "-P",
    `home:${options.outputDir}`,
    "-P",
    `temp:${tempDir}`,
    "-o",
    outputTemplate,
  ];

  if (settings.ffmpegPath.trim() && settings.ffmpegPath.trim() !== "ffmpeg") {
    args.push("--ffmpeg-location", settings.ffmpegPath.trim());
  }

  const cookiesBrowserArg = resolveCookiesFromBrowserArg(
    settings.cookiesFromBrowser,
  );
  if (cookiesBrowserArg) {
    args.push("--cookies-from-browser", cookiesBrowserArg);
  }

  if (!options.downloadPlaylist) {
    args.push("--no-playlist");
  }

  if (options.mode === "audio") {
    args.push(
      "-f",
      "bestaudio/best",
      "--extract-audio",
      "--audio-format",
      options.audioFormat,
      "--audio-quality",
      options.audioQuality,
    );
  } else {
    if (options.videoQuality === "best") {
      args.push("-f", "bv*+ba/b");
    } else {
      args.push(
        "-f",
        `bv*[height<=${options.videoQuality}]+ba/b[height<=${options.videoQuality}]/bv*+ba/b`,
      );
    }
    // --merge-output-format only applies when yt-dlp has to merge separate
    // audio and video streams. Remux as well so single-file source formats
    // use the selected container before subtitle embedding runs.
    args.push(
      "--merge-output-format",
      options.videoFormat,
      "--remux-video",
      options.videoFormat,
    );
  }

  const selectedSubtitleTracks = options.subtitleTracks ?? [];
  if (options.embedSubtitles && selectedSubtitleTracks.length > 0) {
    const subtitleLanguages = [
      ...new Set(selectedSubtitleTracks.map((track) => track.language)),
    ];
    args.push(
      ...(selectedSubtitleTracks.some((track) => track.source === "write")
        ? ["--write-subs"]
        : []),
      ...(selectedSubtitleTracks.some((track) => track.source === "generated")
        ? ["--write-auto-subs"]
        : []),
      ...(options.mode === "audio"
        ? ["--sub-format", "vtt"]
        : ["--embed-subs"]),
      "--sub-langs",
      subtitleLanguages.join(","),
      "--extractor-args",
      "youtube:skip=translated_subs",
      "--sleep-subtitles",
      "5",
    );
  }

  if (
    options.embedThumbnail &&
    (options.mode !== "audio" || options.audioFormat !== "wav")
  ) {
    args.push("--embed-thumbnail");
  }

  if (options.embedMetadata) {
    args.push("--embed-metadata");
  }

  if (options.sponsorBlock) {
    args.push("--sponsorblock-remove", "sponsor");
  }

  args.push(
    "--print",
    "after_move:FINAL_PATH:%(playlist_index|0)s:%(filepath)j",
  );
  if (options.downloadPlaylist) {
    args.push(
      "--print",
      "before_dl:PLAYLIST_ITEM:%(playlist_index|0)s\t%(id)j\t%(title)j\t%(webpage_url)j\t%(thumbnail)j\t%(uploader)j",
    );
  }
  args.push(url);
  return args;
}

function resolveDomainOutputDir(
  url: string,
  options: DownloadOptions,
  settings: AppSettings,
): string {
  let configured: string | undefined;
  try {
    const hostname = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    const rule = Object.entries(settings.domainDownloadDirs)
      .map(([domain, folder]) => ({
        domain: domain.toLowerCase().replace(/^www\./, ""),
        folder,
      }))
      .sort((a, b) => b.domain.length - a.domain.length)
      .find(
        ({ domain }) => hostname === domain || hostname.endsWith(`.${domain}`),
      );
    configured = rule?.folder;
  } catch {
    // Keep the configured general output folder for malformed or local URLs.
  }
  const baseOutputDir = options.outputDir.trim() || settings.outputDir;
  if (!configured?.trim()) {
    mkdirSync(baseOutputDir, { recursive: true });
    return baseOutputDir;
  }
  const expanded = configured.replace(
    /%([A-Za-z_][A-Za-z0-9_]*)%/g,
    // oxlint-disable-next-line no-restricted-properties -- Expand arbitrary OS env vars (e.g. %USERPROFILE%, %LOCALAPPDATA%); t3-env strips undeclared keys.
    (_, key: string) => process.env[key] ?? `%${key}%`,
  );
  const outputDir = isAbsolute(expanded)
    ? expanded
    : resolve(baseOutputDir, expanded);
  mkdirSync(outputDir, { recursive: true });
  return outputDir;
}

function parsePrintedFilePath(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "NA" || trimmed === "null") return undefined;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed === "string" && parsed.length > 0) {
      return parsed;
    }
    return undefined;
  } catch {
    return trimmed;
  }
}

export class YtDlpService extends Context.Service<
  YtDlpService,
  {
    readonly checkBinaries: Effect.Effect<BinaryStatus>;
    readonly fetchMetadata: (
      url: string,
    ) => Effect.Effect<VideoMetadata, MetadataFetchError>;
    readonly startDownload: (
      id: string,
      url: string,
      options: DownloadOptions,
      onEvent: (event: DownloadProgressEvent) => void,
    ) => Effect.Effect<boolean>;
    readonly cancelDownload: (id: string) => Effect.Effect<boolean>;
    readonly cancelAllDownloads: Effect.Effect<void>;
  }
>()("YtDlpService") {}

export const YtDlpServiceLive = Layer.effect(
  YtDlpService,
  Effect.gen(function* () {
    const settingsService = yield* SettingsService;
    const activeProcesses = new Map<string, ChildProcess>();

    const killProcess = (id: string): boolean => {
      const child = activeProcesses.get(id);
      if (!child) return false;

      activeProcesses.delete(id);

      if (process.platform === "win32" && child.pid) {
        spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
          windowsHide: true,
        });
      } else {
        child.kill("SIGTERM");
      }

      return true;
    };

    const checkBinaries: Effect.Effect<BinaryStatus> = Effect.gen(function* () {
      const settings = yield* settingsService.get;
      const ytDlpBin = settings.ytDlpPath.trim() || "yt-dlp";
      const ffmpegBin = settings.ffmpegPath.trim() || "ffmpeg";

      const checkYtDlp = Effect.tryPromise(() =>
        execFileAsync(ytDlpBin, ["--version"], { windowsHide: true }),
      ).pipe(
        Effect.map((res) => ({
          available: true,
          version: res.stdout.trim().split("\n")[0] || null,
        })),
        Effect.catch(() => Effect.succeed({ available: false, version: null })),
      );

      const checkFfmpeg = Effect.tryPromise(() =>
        execFileAsync(ffmpegBin, ["-version"], { windowsHide: true }),
      ).pipe(
        Effect.map((res) => {
          const firstLine = res.stdout.trim().split("\n")[0] || "";
          const match = firstLine.match(/ffmpeg version\s+([^\s]+)/i);
          return {
            available: true,
            version: match?.[1] ?? (firstLine || null),
          };
        }),
        Effect.catch(() => Effect.succeed({ available: false, version: null })),
      );

      const [ytDlpResult, ffmpegResult] = yield* Effect.all(
        [checkYtDlp, checkFfmpeg],
        {
          concurrency: "unbounded",
        },
      );

      return {
        ytDlpAvailable: ytDlpResult.available,
        ytDlpVersion: ytDlpResult.version,
        ffmpegAvailable: ffmpegResult.available,
        ffmpegVersion: ffmpegResult.version,
      };
    });

    const fetchMetadata = (
      url: string,
    ): Effect.Effect<VideoMetadata, MetadataFetchError> =>
      Effect.gen(function* () {
        const settings = yield* settingsService.get;
        const ytDlpBin = settings.ytDlpPath.trim() || "yt-dlp";
        const args = [
          "--dump-single-json",
          "--no-warnings",
          "--flat-playlist",
          "--skip-download",
        ];

        const cookiesBrowserArg = resolveCookiesFromBrowserArg(
          settings.cookiesFromBrowser,
        );
        if (cookiesBrowserArg) {
          args.push("--cookies-from-browser", cookiesBrowserArg);
        }

        args.push(url);

        const { stdout } = yield* Effect.tryPromise({
          try: () =>
            execFileAsync(ytDlpBin, args, {
              windowsHide: true,
              maxBuffer: 1024 * 1024 * 20,
            }),
          catch: (cause) =>
            new MetadataFetchError({
              url,
              message:
                cause instanceof Error
                  ? cause.message
                  : "Failed to fetch video metadata",
              cause,
            }),
        });

        const data = yield* Effect.try({
          try: () => JSON.parse(stdout) as Record<string, unknown>,
          catch: (cause) =>
            new MetadataFetchError({
              url,
              message: "Failed to parse yt-dlp metadata JSON",
              cause,
            }),
        });

        const entries = Array.isArray(data.entries)
          ? (data.entries as Array<Record<string, unknown>>)
          : [];
        const isPlaylist =
          data["_type"] === "playlist" || Array.isArray(data.entries);
        const firstEntry = entries[0];
        const thumbnails = Array.isArray(data.thumbnails)
          ? (data.thumbnails as Array<Record<string, unknown>>)
          : [];

        const lastThumbnail = thumbnails.at(-1);
        const thumbnail =
          (typeof data.thumbnail === "string" && data.thumbnail) ||
          (typeof firstEntry?.thumbnail === "string" && firstEntry.thumbnail) ||
          (typeof lastThumbnail?.url === "string" ? lastThumbnail.url : null);

        const subtitleTracks = [
          ...readSubtitleTracks(data.subtitles, "write"),
          ...readSubtitleTracks(data.automatic_captions, "generated"),
        ];

        return {
          id: String(data.id || Date.now()),
          title: String(data.title || "Untitled Media"),
          uploader: String(
            data.uploader ||
              data.channel ||
              data.playlist_uploader ||
              "Unknown",
          ),
          duration: typeof data.duration === "number" ? data.duration : null,
          viewCount:
            typeof data.view_count === "number" ? data.view_count : null,
          uploadDate:
            typeof data.upload_date === "string" ? data.upload_date : null,
          thumbnail: thumbnail || null,
          webpageUrl: String(data.webpage_url || url),
          extractor: String(data.extractor_key || data.extractor || "Unknown"),
          isPlaylist,
          playlistCount: isPlaylist
            ? typeof data.playlist_count === "number"
              ? data.playlist_count
              : entries.length
            : null,
          playlistEntries: isPlaylist
            ? entries.map((entry, index) => {
                const entryId =
                  typeof entry.id === "string" || typeof entry.id === "number"
                    ? String(entry.id)
                    : `${index + 1}`;
                const entryUrl =
                  typeof entry.webpage_url === "string"
                    ? entry.webpage_url
                    : typeof entry.url === "string" &&
                        /^https?:\/\//i.test(entry.url)
                      ? entry.url
                      : entryId
                        ? `https://www.youtube.com/watch?v=${encodeURIComponent(entryId)}`
                        : url;
                const entryThumbnails = Array.isArray(entry.thumbnails)
                  ? (entry.thumbnails as Array<Record<string, unknown>>)
                  : [];
                const entryThumbnail =
                  (typeof entry.thumbnail === "string" && entry.thumbnail) ||
                  entryThumbnails
                    .map((thumbnail) => thumbnail.url)
                    .find(
                      (value): value is string => typeof value === "string",
                    ) ||
                  null;

                return {
                  id: entryId,
                  title: String(entry.title || `Video ${index + 1}`),
                  url: entryUrl,
                  thumbnail: entryThumbnail,
                  uploader: String(
                    entry.uploader ||
                      entry.channel ||
                      entry.playlist_uploader ||
                      "Unknown",
                  ),
                };
              })
            : undefined,
          subtitleTracks,
        };
      });

    const startDownload = (
      id: string,
      url: string,
      options: DownloadOptions,
      onEvent: (event: DownloadProgressEvent) => void,
    ): Effect.Effect<boolean> =>
      Effect.gen(function* () {
        if (activeProcesses.has(id)) {
          killProcess(id);
        }

        const settings = yield* settingsService.get;
        const ytDlpBin = settings.ytDlpPath.trim() || "yt-dlp";
        const resolvedOptions = {
          ...options,
          outputDir: resolveDomainOutputDir(url, options, settings),
        };

        const runAttempt = (attemptOptions: DownloadOptions) => {
          const tempDir = join(tmpdir(), "ytd-studio", id);
          mkdirSync(tempDir, { recursive: true });
          const cleanupTempDir = () => {
            try {
              rmSync(tempDir, { recursive: true, force: true });
            } catch {
              // Best-effort cleanup of per-download temp files.
            }
          };

          const args = buildDownloadArgs(
            url,
            { ...attemptOptions, outputDir: resolvedOptions.outputDir },
            settings,
            tempDir,
          );

          onEvent({
            id,
            status: "downloading",
            progress: 0,
            logLine: `$ ${ytDlpBin} ${args.join(" ")}`,
          });

          const child = spawn(ytDlpBin, args, {
            windowsHide: true,
            env: {
              // oxlint-disable-next-line no-restricted-properties -- Pass full OS env (LOCALAPPDATA, APPDATA, PATH, etc.) so yt-dlp can locate browser cookies and binaries.
              ...process.env,
              PYTHONUTF8: "1",
              PYTHONIOENCODING: "utf-8",
            },
          });
          activeProcesses.set(id, child);

          const isCurrentProcess = () => activeProcesses.get(id) === child;

          let finalFilePath: string | undefined;
          const playlistFiles = new Map<number, string>();
          let currentPlaylistIndex = 1;
          let lastError = "";

          const handleLine = (rawLine: string, isErrorStream: boolean) => {
            if (!isCurrentProcess()) return;

            const line = rawLine.trim();
            if (!line) return;

            const playlistProgressMatch = line.match(
              /Downloading item\s+(\d+)\s+of\s+(\d+)/i,
            );
            if (playlistProgressMatch) {
              currentPlaylistIndex = Number(playlistProgressMatch[1]);
              if (Number.isInteger(currentPlaylistIndex)) {
                onEvent({ id, currentPlaylistIndex });
              }
            }

            if (line.startsWith("PLAYLIST_ITEM:")) {
              const [
                indexValue,
                idValue,
                titleValue,
                urlValue,
                thumbnailValue,
                uploaderValue,
              ] = line.slice("PLAYLIST_ITEM:".length).split("\t");
              const parseJsonValue = (value: string | undefined): unknown => {
                if (!value) return undefined;
                try {
                  return JSON.parse(value) as unknown;
                } catch {
                  return value;
                }
              };
              const index = Number(indexValue);
              const parsedId = parseJsonValue(idValue);
              const parsedTitle = parseJsonValue(titleValue);
              const parsedUrl = parseJsonValue(urlValue);
              const parsedThumbnail = parseJsonValue(thumbnailValue);
              const parsedUploader = parseJsonValue(uploaderValue);
              if (
                Number.isInteger(index) &&
                index > 0 &&
                typeof parsedTitle === "string"
              ) {
                onEvent({
                  id,
                  currentPlaylistIndex: index,
                  playlistEntry: {
                    index,
                    video: {
                      id: String(parsedId ?? index),
                      title: parsedTitle,
                      url: typeof parsedUrl === "string" ? parsedUrl : url,
                      thumbnail:
                        typeof parsedThumbnail === "string"
                          ? parsedThumbnail
                          : null,
                      uploader:
                        typeof parsedUploader === "string"
                          ? parsedUploader
                          : "Unknown",
                    },
                  },
                });
              }
              return;
            }

            if (line.startsWith("FINAL_PATH:")) {
              const separatorIndex = line.indexOf(":", "FINAL_PATH:".length);
              const playlistIndex = Number(
                line.slice("FINAL_PATH:".length, separatorIndex),
              );
              const parsedPath = parsePrintedFilePath(
                line.slice(separatorIndex + 1),
              );
              if (parsedPath) {
                finalFilePath = parsedPath;
                if (Number.isInteger(playlistIndex) && playlistIndex > 0) {
                  playlistFiles.set(playlistIndex, parsedPath);
                }
                onEvent({
                  id,
                  filePath: finalFilePath,
                  playlistIndex,
                  playlistFiles: [...playlistFiles].map(([index, path]) => ({
                    index,
                    path,
                  })),
                });
              }
              return;
            }

            const progressMatch = line.match(PROGRESS_REGEX);
            if (progressMatch) {
              const percent = parseFloat(progressMatch[1] ?? "0");
              onEvent({
                id,
                status: "downloading",
                playlistIndex: currentPlaylistIndex,
                progress: Number.isFinite(percent)
                  ? Math.min(100, Math.max(0, percent))
                  : 0,
                totalSize: progressMatch[2],
                speed: progressMatch[3] ?? progressMatch[5] ?? "",
                eta: progressMatch[4] ?? "",
                logLine: `[stream:${attemptOptions.mode === "audio" ? "audio" : "video"}] ${progressMatch[1]}% of ${progressMatch[2]}${progressMatch[3] ? ` · ${progressMatch[3]} · ETA ${progressMatch[4]}` : progressMatch[5] ? ` · ${progressMatch[5]}` : ""}`,
                playlistProgress: {
                  index: currentPlaylistIndex,
                  status: "downloading",
                  progress: Number.isFinite(percent)
                    ? Math.min(100, Math.max(0, percent))
                    : 0,
                  speed: progressMatch[3] ?? progressMatch[5] ?? "",
                  eta: progressMatch[4] ?? "",
                },
              });
              return;
            }

            const unknownSizeMatch = line.match(UNKNOWN_SIZE_PROGRESS_REGEX);
            if (unknownSizeMatch) {
              const [, downloaded, speed, elapsed] = unknownSizeMatch;
              onEvent({
                id,
                speed: speed ?? "",
                logLine: `[stream:download] ${downloaded} · ${speed} (${elapsed})`,
              });
              return;
            }

            if (
              line.startsWith("[Merger]") ||
              line.startsWith("[ExtractAudio]") ||
              line.startsWith("[EmbedThumbnail]") ||
              line.startsWith("[EmbedSubtitle]") ||
              line.startsWith("[Metadata]") ||
              line.startsWith("[SponsorBlock]") ||
              line.startsWith("[ModifyChapters]") ||
              line.startsWith("[VideoRemuxer]") ||
              line.startsWith("[VideoConvertor]") ||
              line.startsWith("[Fixup")
            ) {
              onEvent({
                id,
                status: "post-processing",
                progress: 99,
                playlistIndex: currentPlaylistIndex,
                playlistProgress: {
                  index: currentPlaylistIndex,
                  status: "post-processing",
                  progress: 99,
                  speed: "",
                  eta: "",
                },
                logLine: `[stream:encoding] ${line}`,
              });
              return;
            }

            if (isErrorStream && line.toLowerCase().includes("error:")) {
              lastError = line;
            }

            onEvent({ id, logLine: line });
          };

          let stdoutBuffer = "";
          child.stdout?.setEncoding("utf8");
          child.stdout?.on("data", (chunk: string) => {
            if (!isCurrentProcess()) return;
            stdoutBuffer += chunk;
            const lines = stdoutBuffer.split(/\r?\n/);
            stdoutBuffer = lines.pop() ?? "";
            for (const line of lines) {
              handleLine(line, false);
            }
          });

          let stderrBuffer = "";
          child.stderr?.setEncoding("utf8");
          child.stderr?.on("data", (chunk: string) => {
            if (!isCurrentProcess()) return;
            stderrBuffer += chunk;
            const lines = stderrBuffer.split(/\r?\n/);
            stderrBuffer = lines.pop() ?? "";
            for (const line of lines) {
              handleLine(line, true);
            }
          });

          child.on("error", (err) => {
            if (!isCurrentProcess()) return;
            activeProcesses.delete(id);
            cleanupTempDir();
            onEvent({
              id,
              status: "error",
              speed: "",
              eta: "",
              error: err.message,
              logLine: `Process error: ${err.message}`,
            });
          });

          child.on("close", (code, signal) => {
            if (!isCurrentProcess()) {
              return;
            }

            if (stdoutBuffer.trim()) {
              handleLine(stdoutBuffer, false);
              stdoutBuffer = "";
            }
            if (stderrBuffer.trim()) {
              handleLine(stderrBuffer, true);
              stderrBuffer = "";
            }

            activeProcesses.delete(id);

            if (code === 0) {
              const finishSuccess = () => {
                cleanupTempDir();
                onEvent({
                  id,
                  status: "completed",
                  progress: 100,
                  speed: "",
                  eta: "",
                  filePath: finalFilePath,
                  playlistFiles: [...playlistFiles].map(([index, path]) => ({
                    index,
                    path,
                  })),
                  playlistProgress: {
                    index: currentPlaylistIndex,
                    status: "completed",
                    progress: 100,
                    speed: "",
                    eta: "",
                  },
                  logLine: "Download finished successfully.",
                });
              };

              if (
                attemptOptions.mode === "audio" &&
                attemptOptions.embedSubtitles &&
                finalFilePath
              ) {
                const ffmpegBin = settings.ffmpegPath.trim() || "ffmpeg";
                onEvent({
                  id,
                  status: "post-processing",
                  progress: 99,
                  logLine: "[Lyrics] Converting subtitles to .lrc...",
                });
                void processAudioLyrics(finalFilePath, ffmpegBin, (logLine) => {
                  onEvent({
                    id,
                    status: "post-processing",
                    progress: 99,
                    logLine: `[stream:subtitles] ${logLine}`,
                  });
                })
                  .catch((err: unknown) => {
                    const msg =
                      err instanceof Error ? err.message : String(err);
                    onEvent({
                      id,
                      status: "post-processing",
                      progress: 99,
                      logLine: `[Lyrics] Warning: failed to process lyrics (${msg})`,
                    });
                  })
                  .finally(finishSuccess);
              } else {
                finishSuccess();
              }
            } else if (signal) {
              cleanupTempDir();
              onEvent({
                id,
                status: "cancelled",
                speed: "",
                eta: "",
                logLine: `Process terminated (${signal}).`,
              });
            } else {
              cleanupTempDir();
              onEvent({
                id,
                status: "error",
                speed: "",
                eta: "",
                error: lastError || `yt-dlp exited with code ${code}`,
                logLine: `Exited with code ${code}`,
              });
            }
          });
        };

        runAttempt(options);

        return true;
      });

    const cancelDownload = (id: string): Effect.Effect<boolean> =>
      Effect.sync(() => killProcess(id));

    const cancelAllDownloads: Effect.Effect<void> = Effect.sync(() => {
      for (const id of Array.from(activeProcesses.keys())) {
        killProcess(id);
      }
    });

    return {
      checkBinaries,
      fetchMetadata,
      startDownload,
      cancelDownload,
      cancelAllDownloads,
    };
  }),
);
