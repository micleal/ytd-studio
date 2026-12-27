import { Context, Effect, Layer, Schema } from "effect";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { SettingsWriteError } from "../errors";
import { PlayerSettingsSchema, type PlayerSettings } from "../schemas";

export function getDefaultPlayerSettings(): PlayerSettings {
  return {
    ffmpegPath: "ffmpeg",
    theme: "dark",
    subtitleFontSize: 16,
    subtitleBackgroundEnabled: true,
    subtitleColor: "white",
    volume: 1,
  };
}

export class PlayerSettingsService extends Context.Service<
  PlayerSettingsService,
  {
    readonly get: Effect.Effect<PlayerSettings>;
    readonly update: (
      partial: Partial<PlayerSettings>,
    ) => Effect.Effect<PlayerSettings, SettingsWriteError>;
  }
>()("PlayerSettingsService") {}

export function makePlayerSettingsServiceLive(getUserDataDir: () => string) {
  const getSettingsFilePath = () => join(getUserDataDir(), "settings.json");

  const loadSettingsEffect: Effect.Effect<PlayerSettings> = Effect.sync(() => {
    const defaults = getDefaultPlayerSettings();
    const settingsFile = getSettingsFilePath();
    try {
      if (!existsSync(settingsFile)) {
        return defaults;
      }
      const raw = readFileSync(settingsFile, "utf-8");
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const merged = {
        ffmpegPath: parsed.ffmpegPath || defaults.ffmpegPath,
        theme: parsed.theme || defaults.theme,
        subtitleFontSize:
          typeof parsed.subtitleFontSize === "number" &&
          Number.isFinite(parsed.subtitleFontSize)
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
        volume:
          typeof parsed.volume === "number" && Number.isFinite(parsed.volume)
            ? Math.min(1, Math.max(0, parsed.volume))
            : defaults.volume,
      };
      return Schema.decodeUnknownSync(PlayerSettingsSchema)(merged);
    } catch {
      return defaults;
    }
  });

  return Layer.succeed(PlayerSettingsService, {
    get: loadSettingsEffect,
    update: (partial) =>
      Effect.gen(function* () {
        const current = yield* loadSettingsEffect;
        const candidate = { ...current, ...partial };
        const next = yield* Effect.try({
          try: () => Schema.decodeUnknownSync(PlayerSettingsSchema)(candidate),
          catch: (cause) =>
            new SettingsWriteError({
              message: "Invalid settings payload",
              cause,
            }),
        });

        yield* Effect.try({
          try: () => {
            const dir = getUserDataDir();
            if (!existsSync(dir)) {
              mkdirSync(dir, { recursive: true });
            }
            writeFileSync(
              getSettingsFilePath(),
              JSON.stringify(next, null, 2),
              "utf-8",
            );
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
}
