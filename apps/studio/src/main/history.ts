import { Context, Effect, Layer, Schema } from "effect";
import { app } from "electron";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { join } from "path";

import { DownloadItemSchema, HistoryWriteError } from "@ytd/shared";
import type { DownloadItem } from "@ytd/shared";

const MAX_HISTORY_ITEMS = 200;
const FINISHED_STATUSES = new Set<DownloadItem["status"]>([
  "completed",
  "error",
  "cancelled",
]);

const getHistoryFilePath = () =>
  join(app.getPath("userData"), "download-history.json");

const decodeDownloadItem = Schema.decodeUnknownSync(DownloadItemSchema);

export class HistoryService extends Context.Service<
  HistoryService,
  {
    readonly get: Effect.Effect<readonly DownloadItem[]>;
    readonly save: (
      items: readonly DownloadItem[],
    ) => Effect.Effect<void, HistoryWriteError>;
    readonly clear: Effect.Effect<void, HistoryWriteError>;
  }
>()("HistoryService") {}

const loadHistoryEffect: Effect.Effect<readonly DownloadItem[]> = Effect.sync(
  () => {
    const historyFile = getHistoryFilePath();
    try {
      if (!existsSync(historyFile)) {
        return [];
      }
      const raw = readFileSync(historyFile, "utf-8");
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }

      const items: DownloadItem[] = [];
      for (const entry of parsed) {
        try {
          const decoded = decodeDownloadItem(entry);
          if (FINISHED_STATUSES.has(decoded.status)) {
            items.push(decoded);
          }
        } catch {
          // Skip malformed entries without discarding valid history
        }
      }
      return items.slice(0, MAX_HISTORY_ITEMS);
    } catch {
      return [];
    }
  },
);

export const HistoryServiceLive = Layer.succeed(HistoryService, {
  get: loadHistoryEffect,
  save: (items) =>
    Effect.try({
      try: () => {
        const persistable: DownloadItem[] = [];
        for (const item of items) {
          if (!FINISHED_STATUSES.has(item.status)) continue;
          persistable.push(decodeDownloadItem(item));
          if (persistable.length >= MAX_HISTORY_ITEMS) break;
        }

        const dir = app.getPath("userData");
        if (!existsSync(dir)) {
          mkdirSync(dir, { recursive: true });
        }
        writeFileSync(
          getHistoryFilePath(),
          JSON.stringify(persistable, null, 2),
          "utf-8",
        );
      },
      catch: (cause) =>
        new HistoryWriteError({
          message: "Failed to persist download history to disk",
          cause,
        }),
    }),
  clear: Effect.try({
    try: () => {
      const historyFile = getHistoryFilePath();
      if (existsSync(historyFile)) {
        rmSync(historyFile, { force: true });
      }
    },
    catch: (cause) =>
      new HistoryWriteError({
        message: "Failed to clear download history",
        cause,
      }),
  }),
});
