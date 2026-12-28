import { Context, Effect, Layer } from "effect";

import {
  LocalFontsError,
  MetadataFetchError,
  SettingsWriteError,
} from "@ytd/shared";
import type { AppSettings } from "@ytd/shared";

interface LocalFontData {
  readonly family: string;
}

type FetchMetadataResult = Awaited<ReturnType<typeof window.api.fetchMetadata>>;

export class StudioApi extends Context.Service<
  StudioApi,
  {
    readonly fetchMetadata: (
      url: string,
    ) => Effect.Effect<FetchMetadataResult, MetadataFetchError>;
    readonly queryLocalFonts: Effect.Effect<
      ReadonlyArray<string>,
      LocalFontsError
    >;
    readonly getSettings: Effect.Effect<AppSettings, SettingsWriteError>;
    readonly updateSettings: (
      partial: Partial<AppSettings>,
    ) => Effect.Effect<AppSettings, SettingsWriteError>;
  }
>()("@ytd/studio/StudioApi") {}

export const StudioApiLive = Layer.succeed(StudioApi, {
  fetchMetadata: (url) =>
    Effect.tryPromise({
      try: () => window.api.fetchMetadata(url),
      catch: (cause) =>
        new MetadataFetchError({
          url,
          message:
            cause instanceof Error
              ? cause.message
              : "Failed to fetch video info",
          cause,
        }),
    }),
  queryLocalFonts: Effect.gen(function* () {
    if (!("queryLocalFonts" in window)) {
      return [];
    }

    const entries = yield* Effect.tryPromise({
      try: () =>
        (
          window as unknown as {
            queryLocalFonts: () => Promise<ReadonlyArray<LocalFontData>>;
          }
        ).queryLocalFonts(),
      catch: (cause) =>
        new LocalFontsError({
          message:
            cause instanceof Error
              ? cause.message
              : "Failed to query local fonts",
          cause,
        }),
    });

    return [...new Set(entries.map((entry) => entry.family))].sort((a, b) =>
      a.localeCompare(b),
    );
  }),
  getSettings: Effect.tryPromise({
    try: () => window.api.getSettings(),
    catch: (cause) =>
      new SettingsWriteError({
        message:
          cause instanceof Error ? cause.message : "Failed to load settings",
        cause,
      }),
  }),
  updateSettings: (partial) =>
    Effect.tryPromise({
      try: () => window.api.updateSettings(partial),
      catch: (cause) =>
        new SettingsWriteError({
          message:
            cause instanceof Error
              ? cause.message
              : "Failed to update settings",
          cause,
        }),
    }),
});
