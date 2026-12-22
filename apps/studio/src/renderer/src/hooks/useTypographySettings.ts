import { useCallback, useEffect, useState } from "react";

export type FontTarget = "sans" | "mono";

export interface TypographyPreferences {
  sans: string | null;
  mono: string | null;
  sansSize: number;
  monoSize: number;
  wordWrap: boolean;
}

const STORAGE_KEY = "app.typography.v1";

export const DEFAULT_TYPOGRAPHY: TypographyPreferences = {
  sans: "Inter Variable",
  mono: "Monaspace Neon Variable",
  sansSize: 16,
  monoSize: 16,
  wordWrap: true,
};

const FALLBACKS: Record<FontTarget, string> = {
  sans: '"Inter Variable", ui-sans-serif, system-ui, sans-serif',
  mono: '"Monaspace Neon Variable", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
};

interface LocalFontData {
  family: string;
}

function readStored(): TypographyPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_TYPOGRAPHY;
    const parsed = JSON.parse(raw) as Partial<TypographyPreferences>;
    return {
      sans: typeof parsed.sans === "string" ? parsed.sans : null,
      mono: typeof parsed.mono === "string" ? parsed.mono : null,
      sansSize: typeof parsed.sansSize === "number" ? parsed.sansSize : 16,
      monoSize: typeof parsed.monoSize === "number" ? parsed.monoSize : 16,
      wordWrap: typeof parsed.wordWrap === "boolean" ? parsed.wordWrap : true,
    };
  } catch {
    return DEFAULT_TYPOGRAPHY;
  }
}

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
  const [prefs, setPrefs] = useState<TypographyPreferences>(readStored);
  const [systemFonts, setSystemFonts] = useState<string[]>([]);
  const [loadingFonts, setLoadingFonts] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    applyFamily("sans", prefs.sans);
    applyFamily("mono", prefs.mono);
    root.style.setProperty("--font-size-sans", `${prefs.sansSize}px`);
    root.style.setProperty("--font-size-mono", `${prefs.monoSize}px`);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors
    }
  }, [prefs]);

  const loadSystemFonts = useCallback(async () => {
    if (systemFonts.length > 0 || loadingFonts || !("queryLocalFonts" in window)) {
      return;
    }

    setLoadingFonts(true);
    try {
      const entries = await (
        window as Window & { queryLocalFonts: () => Promise<LocalFontData[]> }
      ).queryLocalFonts();
      const unique = [...new Set(entries.map((entry) => entry.family))].sort((a, b) =>
        a.localeCompare(b),
      );
      setSystemFonts(unique);
    } finally {
      setLoadingFonts(false);
    }
  }, [systemFonts.length, loadingFonts]);

  const update = useCallback(
    <K extends keyof TypographyPreferences>(key: K, value: TypographyPreferences[K]) => {
      setPrefs((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const resetTarget = useCallback((target: FontTarget) => {
    setPrefs((prev) =>
      target === "sans"
        ? { ...prev, sans: null, sansSize: DEFAULT_TYPOGRAPHY.sansSize }
        : { ...prev, mono: null, monoSize: DEFAULT_TYPOGRAPHY.monoSize },
    );
  }, []);

  const resetAll = useCallback(() => setPrefs(DEFAULT_TYPOGRAPHY), []);

  return { prefs, systemFonts, loadingFonts, loadSystemFonts, update, resetTarget, resetAll };
}
