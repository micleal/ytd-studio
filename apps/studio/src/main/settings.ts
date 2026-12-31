import { Context, Effect, Layer, Schema } from "effect";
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

import {
  AppSettingsSchema,
  CookiesBrowserSchema,
  PlayerTitleBarStyleSchema,
  SettingsWriteError,
  SubtitleColorSchema,
  ThemeModeSchema,
  UpdateChannelSchema,
  VideoQualitySchema,
  YtDlpCheckIntervalSchema,
  DEFAULT_APP_SETTINGS,
  VideoFormatSchema,
} from "@ytd/shared";
import type { AppSettings } from "@ytd/shared";

import { inferUpdateChannel } from "./updater";

const getSettingsFilePath = () =>
  join(app.getPath("userData"), "settings.json");

export function getDefaultSettings(): AppSettings {
  return {
    outputDir: app.getPath(DEFAULT_APP_SETTINGS.outputDir as "downloads"),
    domainDownloadDirs: DEFAULT_APP_SETTINGS.domainDownloadDirs,
    ytDlpPath: DEFAULT_APP_SETTINGS.ytDlpPath,
    ffmpegPath: DEFAULT_APP_SETTINGS.ffmpegPath,
    ytDlpCheckInterval: DEFAULT_APP_SETTINGS.ytDlpCheckInterval,
    lastYtDlpCheckAt: DEFAULT_APP_SETTINGS.lastYtDlpCheckAt,
    ytDlpDebugMode: DEFAULT_APP_SETTINGS.ytDlpDebugMode,
    cookiesFromBrowser: DEFAULT_APP_SETTINGS.cookiesFromBrowser,
    videoQuality: DEFAULT_APP_SETTINGS.videoQuality,
    videoFormat: DEFAULT_APP_SETTINGS.videoFormat,
    theme: DEFAULT_APP_SETTINGS.theme,
    playerTitleBarStyle: DEFAULT_APP_SETTINGS.playerTitleBarStyle,
    saveDownloadHistory: DEFAULT_APP_SETTINGS.saveDownloadHistory,
    autoAnalyzeUrl: DEFAULT_APP_SETTINGS.autoAnalyzeUrl,
    closeToTaskbar: DEFAULT_APP_SETTINGS.closeToTaskbar,
    startMinimizedToTray: DEFAULT_APP_SETTINGS.startMinimizedToTray,
    launchAtStartup: DEFAULT_APP_SETTINGS.launchAtStartup,
    subtitleFontSize: DEFAULT_APP_SETTINGS.subtitleFontSize,
    subtitleBackgroundEnabled: DEFAULT_APP_SETTINGS.subtitleBackgroundEnabled,
    subtitleColor: DEFAULT_APP_SETTINGS.subtitleColor,
    volume: DEFAULT_APP_SETTINGS.volume,
    hardwareAcceleration: DEFAULT_APP_SETTINGS.hardwareAcceleration,
    directCompositionOverlays: DEFAULT_APP_SETTINGS.directCompositionOverlays,
    updateChannel: inferUpdateChannel(app.getVersion()),
  };
}

export function readStartupGraphicsSettings(): {
  hardwareAcceleration: boolean;
  directCompositionOverlays: boolean;
} {
  const defaults = {
    hardwareAcceleration: DEFAULT_APP_SETTINGS.hardwareAcceleration,
    directCompositionOverlays: DEFAULT_APP_SETTINGS.directCompositionOverlays,
  };
  const settingsFile = getSettingsFilePath();
  try {
    if (!existsSync(settingsFile)) {
      return defaults;
    }
    const parsed = JSON.parse(readFileSync(settingsFile, "utf-8")) as Record<
      string,
      unknown
    >;
    return {
      hardwareAcceleration:
        typeof parsed.hardwareAcceleration === "boolean"
          ? parsed.hardwareAcceleration
          : defaults.hardwareAcceleration,
      directCompositionOverlays:
        typeof parsed.directCompositionOverlays === "boolean"
          ? parsed.directCompositionOverlays
          : defaults.directCompositionOverlays,
    };
  } catch {
    return defaults;
  }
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

const decodeOrDefault = <A>(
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
      ytDlpDebugMode:
        typeof parsed.ytDlpDebugMode === "boolean"
          ? parsed.ytDlpDebugMode
          : defaults.ytDlpDebugMode,
      videoQuality: decodeOrDefault(
        VideoQualitySchema,
        parsed.videoQuality,
        defaults.videoQuality,
      ),
      videoFormat: decodeOrDefault(
        VideoFormatSchema,
        parsed.videFormat,
        defaults.videoFormat,
      ),
      theme: decodeOrDefault(ThemeModeSchema, parsed.theme, defaults.theme),
      playerTitleBarStyle: decodeOrDefault(
        PlayerTitleBarStyleSchema,
        parsed.playerTitleBarStyle,
        defaults.playerTitleBarStyle,
      ),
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
      hardwareAcceleration:
        typeof parsed.hardwareAcceleration === "boolean"
          ? parsed.hardwareAcceleration
          : defaults.hardwareAcceleration,
      directCompositionOverlays:
        typeof parsed.directCompositionOverlays === "boolean"
          ? parsed.directCompositionOverlays
          : defaults.directCompositionOverlays,
      updateChannel: decodeOrDefault(
        UpdateChannelSchema,
        parsed.updateChannel,
        defaults.updateChannel,
      ),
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
      const definedPartial = Object.fromEntries(
        Object.entries(partial).filter(([, value]) => value !== undefined),
      );
      const candidate = { ...current, ...definedPartial };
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
