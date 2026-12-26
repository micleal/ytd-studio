import { app } from "electron";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { Context, Effect, Layer, Schema } from "effect";
import {
  AppSettingsSchema,
  CookiesBrowserSchema,
  SettingsWriteError,
  SubtitleColorSchema,
  ThemeModeSchema,
  VideoQualitySchema,
  YtDlpCheckIntervalSchema,
} from "@ytd/shared";
import type { AppSettings } from "@ytd/shared";
import {
  CLOSE_TO_TASKBAR,
  DOWNLOAD_FOLDER,
  LAUCH_AT_STARTUP,
  START_MINIMIZED,
} from "./defaults";

const getSettingsFilePath = () =>
  join(app.getPath("userData"), "settings.json");

export function getDefaultSettings(): AppSettings {
  return {
    outputDir: app.getPath(DOWNLOAD_FOLDER),
    domainDownloadDirs: {},
    ytDlpPath: "yt-dlp",
    ffmpegPath: "ffmpeg",
    ytDlpCheckInterval: "weekly",
    lastYtDlpCheckAt: null,
    cookiesFromBrowser: "none",
    videoQuality: "1080",
    theme: "dark",
    saveDownloadHistory: true,
    autoAnalyzeUrl: true,
    closeToTaskbar: CLOSE_TO_TASKBAR,
    startMinimizedToTray: START_MINIMIZED,
    launchAtStartup: LAUCH_AT_STARTUP,
    subtitleFontSize: 16,
    subtitleBackgroundEnabled: true,
    subtitleColor: "white",
    volume: 1,
  };
}

export class SettingsService extends Context.Service<
  SettingsService,
  {
    readonly get: Effect.Effect<AppSettings>;
    readonly update: (
      partial: Partial<AppSettings>,
    ) => Effect.Effect<AppSettings, SettingsWriteError>;
  }
>()("SettingsService") {}

const decodeOrDefault = <A,>(
  schema: Schema.Top & { readonly Type: A },
  value: unknown,
  fallback: A,
): A => (Schema.is(schema)(value) ? value : fallback);

const parseDomainDownloadDirs = (
  value: unknown,
  fallback: Record<string, string>,
): Record<string, string> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fallback;
  }
  const result: Record<string, string> = { ...fallback };
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") {
      result[key] = entry;
    }
  }
  return result;
};

const loadSettingsEffect: Effect.Effect<AppSettings> = Effect.sync(() => {
  const defaults = getDefaultSettings();
  const settingsFile = getSettingsFilePath();
  try {
    if (!existsSync(settingsFile)) {
      return defaults;
    }
    const raw = readFileSync(settingsFile, "utf-8");
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const merged: AppSettings = {
      outputDir:
        typeof parsed.outputDir === "string" && parsed.outputDir.length > 0
          ? parsed.outputDir
          : defaults.outputDir,
      domainDownloadDirs: parseDomainDownloadDirs(
        parsed.domainDownloadDirs,
        defaults.domainDownloadDirs,
      ),
      ytDlpPath:
        typeof parsed.ytDlpPath === "string" && parsed.ytDlpPath.length > 0
          ? parsed.ytDlpPath
          : defaults.ytDlpPath,
      ffmpegPath:
        typeof parsed.ffmpegPath === "string" && parsed.ffmpegPath.length > 0
          ? parsed.ffmpegPath
          : defaults.ffmpegPath,
      ytDlpCheckInterval: decodeOrDefault(
        YtDlpCheckIntervalSchema,
        parsed.ytDlpCheckInterval,
        defaults.ytDlpCheckInterval,
      ),
      lastYtDlpCheckAt:
        typeof parsed.lastYtDlpCheckAt === "number" &&
        Number.isFinite(parsed.lastYtDlpCheckAt)
          ? parsed.lastYtDlpCheckAt
          : defaults.lastYtDlpCheckAt,
      cookiesFromBrowser: decodeOrDefault(
        CookiesBrowserSchema,
        parsed.cookiesFromBrowser,
        defaults.cookiesFromBrowser,
      ),
      videoQuality: decodeOrDefault(
        VideoQualitySchema,
        parsed.videoQuality,
        defaults.videoQuality,
      ),
      theme: decodeOrDefault(ThemeModeSchema, parsed.theme, defaults.theme),
      saveDownloadHistory:
        typeof parsed.saveDownloadHistory === "boolean"
          ? parsed.saveDownloadHistory
          : defaults.saveDownloadHistory,
      autoAnalyzeUrl:
        typeof parsed.autoAnalyzeUrl === "boolean"
          ? parsed.autoAnalyzeUrl
          : defaults.autoAnalyzeUrl,
      closeToTaskbar:
        typeof parsed.closeToTaskbar === "boolean"
          ? parsed.closeToTaskbar
          : defaults.closeToTaskbar,
      startMinimizedToTray:
        typeof parsed.startMinimizedToTray === "boolean"
          ? parsed.startMinimizedToTray
          : defaults.startMinimizedToTray,
      launchAtStartup:
        typeof parsed.launchAtStartup === "boolean"
          ? parsed.launchAtStartup
          : defaults.launchAtStartup,
      subtitleFontSize:
        typeof parsed.subtitleFontSize === "number" &&
        Number.isFinite(parsed.subtitleFontSize)
          ? Math.min(22, Math.max(12, parsed.subtitleFontSize))
          : defaults.subtitleFontSize,
      subtitleBackgroundEnabled:
        typeof parsed.subtitleBackgroundEnabled === "boolean"
          ? parsed.subtitleBackgroundEnabled
          : defaults.subtitleBackgroundEnabled,
      subtitleColor: decodeOrDefault(
        SubtitleColorSchema,
        parsed.subtitleColor,
        defaults.subtitleColor,
      ),
      volume:
        typeof parsed.volume === "number" && Number.isFinite(parsed.volume)
          ? Math.min(1, Math.max(0, parsed.volume))
          : defaults.volume,
    };
    return merged;
  } catch (error) {
    console.error("Failed to load settings, falling back to defaults:", error);
    return defaults;
  }
});

export const SettingsServiceLive = Layer.succeed(SettingsService, {
  get: loadSettingsEffect,
  update: (partial) =>
    Effect.gen(function* () {
      const current = yield* loadSettingsEffect;
      const candidate = { ...current, ...partial };
      const next = yield* Effect.try({
        try: () => Schema.decodeUnknownSync(AppSettingsSchema)(candidate),
        catch: (cause) =>
          new SettingsWriteError({
            message: "Invalid settings payload",
            cause,
          }),
      });

      yield* Effect.try({
        try: () => {
          const dir = app.getPath("userData");
          if (!existsSync(dir)) {
            mkdirSync(dir, { recursive: true });
          }
          const targetPath = getSettingsFilePath();
          const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
          try {
            writeFileSync(tempPath, JSON.stringify(next, null, 2), "utf-8");
            renameSync(tempPath, targetPath);
          } catch (writeError) {
            if (existsSync(tempPath)) {
              try {
                unlinkSync(tempPath);
              } catch {
                // Ignore temp cleanup failures
              }
            }
            throw writeError;
          }
        },
        catch: (cause) =>
          new SettingsWriteError({
            message: "Failed to persist settings to disk",
            cause,
          }),
      });

      return next;
    }),
});
