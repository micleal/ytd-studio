import { Effect, Option, Schema } from "effect";
import * as Atom from "effect/reactivity/Atom";

import { DEFAULT_TYPOGRAPHY, TypographyPreferencesSchema } from "@ytd/shared";
import type { AppSettings, TypographyPreferences } from "@ytd/shared";

import { StudioApi, StudioApiLive } from "./runtime";

export const runtimeAtom = Atom.runtime(StudioApiLive);

const TYPOGRAPHY_STORAGE_KEY = "app.typography.v1";

const decodeTypography = Schema.decodeUnknownOption(
  TypographyPreferencesSchema,
);

function readStoredTypography(): TypographyPreferences {
  try {
    const raw = localStorage.getItem(TYPOGRAPHY_STORAGE_KEY);
    if (!raw) return DEFAULT_TYPOGRAPHY;
    const parsed: unknown = JSON.parse(raw);
    return Option.getOrElse(decodeTypography(parsed), () => DEFAULT_TYPOGRAPHY);
  } catch {
    return DEFAULT_TYPOGRAPHY;
  }
}

export function writeStoredTypography(prefs: TypographyPreferences) {
  try {
    localStorage.setItem(TYPOGRAPHY_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export const typographyPrefsAtom = Atom.make<TypographyPreferences>(
  readStoredTypography(),
);

export const settingsAtom = runtimeAtom
  .atom(
    Effect.gen(function* () {
      const api = yield* StudioApi;
      return yield* api.getSettings;
    }),
  )
  .pipe(Atom.withReactivity(["settings"]));

export const updateSettingsAtom = runtimeAtom.fn(
  Effect.fn(function* (partial: Partial<AppSettings>) {
    const api = yield* StudioApi;
    return yield* api.updateSettings(partial);
  }),
  { reactivityKeys: ["settings"] },
);

export const systemFontsAtom = Atom.make<ReadonlyArray<string>>([]);

export const loadSystemFontsAtom = runtimeAtom.fn(
  Effect.fn(function* () {
    const api = yield* StudioApi;
    return yield* api.queryLocalFonts;
  }),
);

export const analyzeMetadataAtom = runtimeAtom.fn(
  Effect.fn(function* (url: string) {
    const api = yield* StudioApi;
    return yield* api.fetchMetadata(url);
  }),
);
