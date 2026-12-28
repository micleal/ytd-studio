import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import type { DownloadItem, StartDownloadPayload } from "@ytd/shared";

import {
  makeTrayStoreServiceLive,
  TrayDownloadsStore,
  TrayStoreService,
} from "./tray-store.ts";

const makeStartPayload = (id: string): StartDownloadPayload => ({
  id,
  url: `https://example.com/${id}`,
  title: `Video ${id}`,
  options: {
    outputDir: "/tmp/downloads",
    mode: "video",
    videoQuality: "best",
    videoFormat: "mp4",
    audioFormat: "mp3",
    audioQuality: "0",
    embedSubtitles: false,
    embedThumbnail: false,
    embedMetadata: false,
    sponsorBlock: false,
    downloadPlaylist: false,
  },
});

const makeHistoryItem = (
  id: string,
  status: DownloadItem["status"],
): DownloadItem => ({
  id,
  url: `https://example.com/${id}`,
  title: `History ${id}`,
  thumbnail: null,
  uploader: "Uploader",
  status,
  progress: 100,
  speed: "",
  eta: "",
  totalSize: "",
  outputDir: "/tmp/downloads",
  filePath: `/tmp/downloads/${id}.mp4`,
  options: makeStartPayload(id).options,
  error: null,
  logs: ["line 1", "line 2"],
  createdAt: 1,
});

describe("TrayDownloadsStore", () => {
  it("strips logs and deduplicates when hydrating from history", () => {
    const store = new TrayDownloadsStore();
    store.upsertStart(makeStartPayload("a"));
    store.initFromHistory([
      makeHistoryItem("a", "completed"),
      makeHistoryItem("b", "completed"),
    ]);

    expect(store.getAll()).toHaveLength(2);
    expect(store.getById("a")?.status).toBe("queued");
    expect(store.getById("b")?.logs).toEqual([]);
  });

  it("ignores progress updates after a download reaches a terminal status", () => {
    const store = new TrayDownloadsStore();
    store.upsertStart(makeStartPayload("x"));

    expect(store.markCancelled("x")).toBe(true);
    expect(store.getById("x")?.status).toBe("cancelled");

    expect(
      store.applyProgress({ id: "x", progress: 50, status: "downloading" }),
    ).toBe(false);
    expect(store.getById("x")?.status).toBe("cancelled");
  });

  it.effect("exposes store state through makeTrayStoreServiceLive", () => {
    const store = new TrayDownloadsStore();
    store.upsertStart(makeStartPayload("1"));
    store.applyProgress({ id: "1", status: "completed", progress: 100 });

    return Effect.gen(function* () {
      const service = yield* TrayStoreService;
      const finished = yield* service.getFinishedItems;
      expect(finished).toHaveLength(1);
      expect(finished[0]?.id).toBe("1");
    }).pipe(Effect.provide(makeTrayStoreServiceLive(store)));
  });
});
