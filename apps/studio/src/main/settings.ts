import { app } from "electron";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { Context, Effect, Layer, Schema } from "effect";
import { AppSettingsSchema, SettingsWriteError } from '@ytd/shared';
import type { AppSettings } from '@ytd/shared';

const getSettingsFilePath = () => join(app.getPath("userData"), "settings.json");

export function getDefaultSettings(): AppSettings {
  return {
    outputDir: app.getPath("downloads"),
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
    closeToTaskbar: false,
    startMinimizedToTray: false,
    launchAtStartup: false,
    subtitleFontSize: 16,
    subtitleBackgroundEnabled: true,
    subtitleColor: "white",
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

const loadSettingsEffect: Effect.Effect<AppSettings> = Effect.sync(() => {
  const defaults = getDefaultSettings();
  const settingsFile = getSettingsFilePath();
  try {
    if (!existsSync(settingsFile)) {
      return defaults;
    }
    const raw = readFileSync(settingsFile, "utf-8");
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const merged = {
      outputDir: parsed.outputDir || defaults.outputDir,
      domainDownloadDirs:
        parsed.domainDownloadDirs && typeof parsed.domainDownloadDirs === "object"
          ? {
              ...defaults.domainDownloadDirs,
              ...(parsed.domainDownloadDirs as Record<string, string>),
            }
          : defaults.domainDownloadDirs,
      ytDlpPath: parsed.ytDlpPath || defaults.ytDlpPath,
      ffmpegPath: parsed.ffmpegPath || defaults.ffmpegPath,
      ytDlpCheckInterval:
        parsed.ytDlpCheckInterval === "daily" ||
        parsed.ytDlpCheckInterval === "weekly" ||
        parsed.ytDlpCheckInterval === "monthly"
          ? parsed.ytDlpCheckInterval
          : defaults.ytDlpCheckInterval,
      lastYtDlpCheckAt:
        typeof parsed.lastYtDlpCheckAt === "number" && Number.isFinite(parsed.lastYtDlpCheckAt)
          ? parsed.lastYtDlpCheckAt
          : defaults.lastYtDlpCheckAt,
      cookiesFromBrowser: parsed.cookiesFromBrowser || defaults.cookiesFromBrowser,
      videoQuality:
        parsed.videoQuality === "best" ||
        parsed.videoQuality === "2160" ||
        parsed.videoQuality === "1440" ||
        parsed.videoQuality === "1080" ||
        parsed.videoQuality === "720" ||
        parsed.videoQuality === "480" ||
        parsed.videoQuality === "360"
          ? parsed.videoQuality
          : defaults.videoQuality,
      theme: parsed.theme || defaults.theme,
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
        typeof parsed.subtitleFontSize === "number" && Number.isFinite(parsed.subtitleFontSize)
          ? Math.min(22, Math.max(12, parsed.subtitleFontSize))
          : defaults.subtitleFontSize,
      subtitleBackgroundEnabled:
        typeof parsed.subtitleBackgroundEnabled === "boolean"
          ? parsed.subtitleBackgroundEnabled
          : defaults.subtitleBackgroundEnabled,
      subtitleColor:
        parsed.subtitleColor === "yellow" || parsed.subtitleColor === "white"
          ? parsed.subtitleColor
          : defaults.subtitleColor,
    };
    return Schema.decodeUnknownSync(AppSettingsSchema)(merged);
  } catch {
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
          writeFileSync(getSettingsFilePath(), JSON.stringify(next, null, 2), "utf-8");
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
