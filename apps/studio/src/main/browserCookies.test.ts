import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  BrowserCookiesService,
  BrowserCookiesServiceLive,
  resolveCookiesFromBrowserArg,
} from "./browserCookies.ts";

describe("browserCookies", () => {
  it("returns null when browser is undefined or 'none'", () => {
    expect(resolveCookiesFromBrowserArg(undefined)).toBeNull();
    expect(resolveCookiesFromBrowserArg("none")).toBeNull();
  });

  it("passes standard browser names through unchanged", () => {
    expect(resolveCookiesFromBrowserArg("chrome")).toBe("chrome");
    expect(resolveCookiesFromBrowserArg("firefox")).toBe("firefox");
    expect(resolveCookiesFromBrowserArg("edge")).toBe("edge");
  });

  it("prefixes zen with firefox: and helium with chromium:", () => {
    expect(resolveCookiesFromBrowserArg("zen")?.startsWith("firefox:")).toBe(
      true,
    );
    expect(
      resolveCookiesFromBrowserArg("helium")?.startsWith("chromium:"),
    ).toBe(true);
  });

  it.effect("exposes resolveArg through BrowserCookiesServiceLive", () =>
    Effect.gen(function* () {
      const service = yield* BrowserCookiesService;
      expect(yield* service.resolveArg("none")).toBeNull();
      expect(yield* service.resolveArg("chrome")).toBe("chrome");
    }).pipe(Effect.provide(BrowserCookiesServiceLive)),
  );
});
