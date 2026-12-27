import { Context, Effect, Layer } from "effect";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import type { CookiesBrowser } from "@ytd/shared";

function getEnvVar(name: string): string | undefined {
  // oxlint-disable-next-line no-restricted-properties -- Read OS env vars (APPDATA, LOCALAPPDATA, XDG_CONFIG_HOME) for browser profile paths; t3-env strips undeclared keys.
  return process.env[name];
}

function getZenProfileCandidates(): [string, ...string[]] {
  const home = homedir();

  if (process.platform === "win32") {
    const appData = getEnvVar("APPDATA") || join(home, "AppData", "Roaming");
    return [join(appData, "zen", "Profiles"), join(appData, "zen")];
  }

  if (process.platform === "darwin") {
    const base = join(home, "Library", "Application Support", "zen");
    return [join(base, "Profiles"), base];
  }

  const xdgConfig = getEnvVar("XDG_CONFIG_HOME") || join(home, ".config");
  return [join(home, ".zen"), join(xdgConfig, "zen")];
}

function getHeliumProfileCandidates(): [string, ...string[]] {
  const home = homedir();

  if (process.platform === "win32") {
    const localAppData =
      getEnvVar("LOCALAPPDATA") || join(home, "AppData", "Local");
    return [
      join(localAppData, "imput", "Helium", "User Data"),
      join(localAppData, "Helium", "User Data"),
    ];
  }

  if (process.platform === "darwin") {
    const appSupport = join(home, "Library", "Application Support");
    return [join(appSupport, "net.imput.helium"), join(appSupport, "Helium")];
  }

  const xdgConfig = getEnvVar("XDG_CONFIG_HOME") || join(home, ".config");
  return [join(xdgConfig, "net.imput.helium"), join(xdgConfig, "helium")];
}

function pickFirstExisting(candidates: [string, ...string[]]): string {
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0];
}

/**
 * Resolves the value passed to yt-dlp's `--cookies-from-browser` flag.
 * Returns `null` when browser cookies are disabled.
 */
export function resolveCookiesFromBrowserArg(
  browser: CookiesBrowser | undefined,
): string | null {
  if (!browser || browser === "none") {
    return null;
  }

  if (browser === "zen") {
    return `firefox:${pickFirstExisting(getZenProfileCandidates())}`;
  }

  if (browser === "helium") {
    return `chromium:${pickFirstExisting(getHeliumProfileCandidates())}`;
  }

  return browser;
}

export class BrowserCookiesService extends Context.Service<
  BrowserCookiesService,
  {
    readonly resolveArg: (
      browser: CookiesBrowser | undefined,
    ) => Effect.Effect<string | null>;
  }
>()("BrowserCookiesService") {}

export const BrowserCookiesServiceLive = Layer.succeed(BrowserCookiesService, {
  resolveArg: (browser) =>
    Effect.sync(() => resolveCookiesFromBrowserArg(browser)),
});
