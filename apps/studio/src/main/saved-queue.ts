import type { DownloadItem } from "@ytd/shared";
import { app } from "electron";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { Schema } from "effect";
import { DownloadItemSchema } from "@ytd/shared";

const getQueueFilePath = () =>
  join(app.getPath("userData"), "saved-download-queue.json");
const getProgressFilePath = () =>
  join(app.getPath("userData"), "download-queue-progress.json");
const decodeDownloadItem = Schema.decodeUnknownSync(DownloadItemSchema);

export type QueueProgressSnapshot = {
  batches: { id: string; itemIds: string[] }[];
  items: DownloadItem[];
};

export function loadSavedQueue(): DownloadItem[] {
  try {
    const filePath = getQueueFilePath();
    if (!existsSync(filePath)) return [];
    const parsed: unknown = JSON.parse(readFileSync(filePath, "utf-8"));
    if (!Array.isArray(parsed)) return [];

    return parsed.flatMap((entry) => {
      try {
        const item = decodeDownloadItem(entry);
        return item.status === "queued" ? [item] : [];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}

export function saveSavedQueue(items: DownloadItem[]): void {
  const queue = items.map((item) => decodeDownloadItem(item));
  const dir = app.getPath("userData");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(getQueueFilePath(), JSON.stringify(queue, null, 2), "utf-8");
}

export function loadQueueProgress(): QueueProgressSnapshot {
  try {
    const filePath = getProgressFilePath();
    if (!existsSync(filePath)) return { batches: [], items: [] };
    const parsed = JSON.parse(
      readFileSync(filePath, "utf-8"),
    ) as Partial<QueueProgressSnapshot>;
    if (!Array.isArray(parsed.items) || !Array.isArray(parsed.batches)) {
      return { batches: [], items: [] };
    }
    const items = parsed.items.flatMap((entry) => {
      try {
        return [decodeDownloadItem(entry)];
      } catch {
        return [];
      }
    });
    const itemIds = new Set(items.map((item) => item.id));
    const batches = parsed.batches
      .flatMap((batch) => {
        if (
          !batch ||
          typeof batch.id !== "string" ||
          !Array.isArray(batch.itemIds)
        ) {
          return [];
        }
        return [
          {
            id: batch.id,
            itemIds: batch.itemIds.filter(
              (id): id is string => typeof id === "string" && itemIds.has(id),
            ),
          },
        ];
      })
      .filter((batch) => batch.itemIds.length > 0);
    return { batches, items };
  } catch {
    return { batches: [], items: [] };
  }
}

export function saveQueueProgress(snapshot: QueueProgressSnapshot): void {
  const items = snapshot.items.map((item) => decodeDownloadItem(item));
  const itemIds = new Set(items.map((item) => item.id));
  const batches = snapshot.batches
    .map((batch) => ({
      id: batch.id,
      itemIds: batch.itemIds.filter((id) => itemIds.has(id)),
    }))
    .filter((batch) => batch.itemIds.length > 0);
  const dir = app.getPath("userData");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(
    getProgressFilePath(),
    JSON.stringify({ batches, items }, null, 2),
    "utf-8",
  );
}
