import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  HistoryWriteError,
  MetadataFetchError,
  RemoteServerError,
  SavedQueueWriteError,
  SettingsWriteError,
} from "./errors.ts";

describe("shared typed errors", () => {
  it.effect("supports Effect.catchTag for storage and service errors", () =>
    Effect.gen(function* () {
      const handle = (
        err: SavedQueueWriteError | HistoryWriteError | SettingsWriteError,
      ) =>
        Effect.fail(err).pipe(
          Effect.catchTag("SavedQueueWriteError", (e) =>
            Effect.succeed(`saved-queue:${e.message}`),
          ),
          Effect.catchTag("HistoryWriteError", (e) =>
            Effect.succeed(`history:${e.message}`),
          ),
          Effect.catchTag("SettingsWriteError", (e) =>
            Effect.succeed(`settings:${e.message}`),
          ),
        );

      expect(
        yield* handle(new SavedQueueWriteError({ message: "disk full" })),
      ).toBe("saved-queue:disk full");
      expect(
        yield* handle(new HistoryWriteError({ message: "readonly" })),
      ).toBe("history:readonly");
      expect(yield* handle(new SettingsWriteError({ message: "denied" }))).toBe(
        "settings:denied",
      );
    }),
  );

  it("preserves metadata and remote server error tags", () => {
    const metaErr = new MetadataFetchError({
      url: "https://example.com",
      message: "timeout",
    });
    const remoteErr = new RemoteServerError({ message: "EADDRINUSE" });

    expect(metaErr._tag).toBe("MetadataFetchError");
    expect(metaErr.url).toBe("https://example.com");
    expect(remoteErr._tag).toBe("RemoteServerError");
  });
});
