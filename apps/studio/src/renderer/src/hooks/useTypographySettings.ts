import { useCallback, useEffect } from "react";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { DEFAULT_TYPOGRAPHY } from "@ytd/shared";
import type { FontTarget, TypographyPreferences } from "@ytd/shared";
import {
  loadSystemFontsAtom,
  typographyPrefsAtom,
  writeStoredTypography,
} from "../lib/atoms";

export { DEFAULT_TYPOGRAPHY };
export type { FontTarget, TypographyPreferences };

const FALLBACKS: Record<FontTarget, string> = {
  sans: '"Inter Variable", ui-sans-serif, system-ui, sans-serif',
  mono: '"Monaspace Neon Variable", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
};

function applyFamily(target: FontTarget, family: string | null) {
  const root = document.documentElement;
  const cssVar = target === "sans" ? "--font-sans" : "--font-mono";

  if (!family) {
    root.style.removeProperty(cssVar);
    if (target === "sans" && document.body) {
      document.body.style.removeProperty("font-family");
    }
    return;
  }

  const escaped = family.replaceAll('"', '\\"');
  const familyStack = `"${escaped}", ${FALLBACKS[target]}`;
  root.style.setProperty(cssVar, familyStack);
  if (target === "sans" && document.body) {
    document.body.style.fontFamily = familyStack;
  }
}

export function useTypographySettings() {
  const [prefs, setPrefs] = useAtom(typographyPrefsAtom);
  const fontsResult = useAtomValue(loadSystemFontsAtom);
  const triggerLoadFonts = useAtomSet(loadSystemFontsAtom);

  const systemFonts = AsyncResult.isSuccess(fontsResult)
    ? [...fontsResult.value]
    : [];
  const loadingFonts = AsyncResult.isWaiting(fontsResult);

  useEffect(() => {
    const root = document.documentElement;
    applyFamily("sans", prefs.sans);
    applyFamily("mono", prefs.mono);
    root.style.setProperty("--font-size-sans", `${prefs.sansSize}px`);
    root.style.setProperty("--font-size-mono", `${prefs.monoSize}px`);
    writeStoredTypography(prefs);
  }, [prefs]);

  const loadSystemFonts = useCallback(() => {
    if (systemFonts.length > 0 || loadingFonts) {
      return;
    }
    triggerLoadFonts();
  }, [systemFonts.length, loadingFonts, triggerLoadFonts]);

  const update = useCallback(
    <K extends keyof TypographyPreferences>(
      key: K,
      value: TypographyPreferences[K],
    ) => {
      setPrefs((prev) => ({ ...prev, [key]: value }));
    },
    [setPrefs],
  );

  const resetTarget = useCallback(
    (target: FontTarget) => {
      setPrefs((prev) =>
        target === "sans"
          ? { ...prev, sans: null, sansSize: DEFAULT_TYPOGRAPHY.sansSize }
          : { ...prev, mono: null, monoSize: DEFAULT_TYPOGRAPHY.monoSize },
      );
    },
    [setPrefs],
  );

  const resetAll = useCallback(
    () => setPrefs(DEFAULT_TYPOGRAPHY),
    [setPrefs],
  );

  return {
    prefs,
    systemFonts,
    loadingFonts,
    loadSystemFonts,
    update,
    resetTarget,
    resetAll,
  };
}
