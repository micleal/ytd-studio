import { Context, Effect, Layer } from "effect";

import type {
  DownloadItem,
  DownloadProgressEvent,
  StartDownloadPayload,
} from "@ytd/shared";

const TERMINAL_STATUSES = new Set<DownloadItem["status"]>([
  "completed",
  "error",
  "cancelled",
]);

function stripLogs(item: DownloadItem): DownloadItem {
  return item.logs.length === 0 ? item : { ...item, logs: [] };
}

export class TrayDownloadsStore {
  private items: DownloadItem[] = [];

  initFromHistory(history: readonly DownloadItem[]): void {
    const existingIds = new Set(this.items.map((item) => item.id));
    const hydrated = history
      .filter((item) => !existingIds.has(item.id))
      .map(stripLogs);
    this.items = [...this.items, ...hydrated];
  }

  getAll(): DownloadItem[] {
    return this.items;
  }

  getById(id: string): DownloadItem | undefined {
    return this.items.find((item) => item.id === id);
  }

  getFinishedItems(): DownloadItem[] {
    return this.items.filter((item) => TERMINAL_STATUSES.has(item.status));
  }

  upsertStart(payload: StartDownloadPayload): void {
    const existing = this.items.find((item) => item.id === payload.id);
    if (existing) {
      this.items = this.items.map((item) =>
        item.id === payload.id
          ? {
              ...item,
              url: payload.url,
              title: payload.title ?? item.title,
              thumbnail:
                payload.thumbnail !== undefined
                  ? payload.thumbnail
                  : item.thumbnail,
              uploader: payload.uploader ?? item.uploader,
              options: payload.options,
              outputDir: payload.options.outputDir,
              status: "queued",
              progress: 0,
              speed: "",
              eta: "",
              error: null,
              logs: [],
            }
          : item,
      );
      return;
    }

    const newItem: DownloadItem = {
      id: payload.id,
      url: payload.url,
      title: payload.title || payload.url,
      thumbnail: payload.thumbnail ?? null,
      uploader: payload.uploader || "Direct URL",
      status: "queued",
      progress: 0,
      speed: "",
      eta: "",
      totalSize: "",
      outputDir: payload.options.outputDir,
      filePath: null,
      options: payload.options,
      error: null,
      logs: [],
      createdAt: payload.createdAt ?? Date.now(),
    };
    this.items = [newItem, ...this.items];
  }

  applyProgress(event: DownloadProgressEvent): boolean {
    let changed = false;
    this.items = this.items.map((item) => {
      if (item.id !== event.id) return item;
      if (TERMINAL_STATUSES.has(item.status)) return item;

      const nextStatus = event.status ?? item.status;
      const nextProgress = event.progress ?? item.progress;
      const nextSpeed = event.speed !== undefined ? event.speed : item.speed;
      const nextEta = event.eta !== undefined ? event.eta : item.eta;
      const nextTotalSize =
        event.totalSize !== undefined ? event.totalSize : item.totalSize;
      const nextFilePath =
        event.filePath !== undefined ? event.filePath : item.filePath;
      const nextError = event.error !== undefined ? event.error : item.error;

      if (
        nextStatus === item.status &&
        nextProgress === item.progress &&
        nextSpeed === item.speed &&
        nextEta === item.eta &&
        nextTotalSize === item.totalSize &&
        nextFilePath === item.filePath &&
        nextError === item.error
      ) {
        return item;
      }

      changed = true;
      return {
        ...item,
        status: nextStatus,
        progress: nextProgress,
        speed: nextSpeed,
        eta: nextEta,
        totalSize: nextTotalSize,
        filePath: nextFilePath,
        error: nextError,
      };
    });
    return changed;
  }

  markCancelled(id: string): boolean {
    let changed = false;
    this.items = this.items.map((item) => {
      if (item.id !== id || TERMINAL_STATUSES.has(item.status)) return item;
      changed = true;
      return {
        ...item,
        status: "cancelled",
        speed: "",
        eta: "",
      };
    });
    return changed;
  }

  resetForRetry(id: string): DownloadItem | undefined {
    let target: DownloadItem | undefined;
    this.items = this.items.map((item) => {
      if (item.id !== id) return item;
      target = {
        ...item,
        status: "queued",
        progress: 0,
        speed: "",
        eta: "",
        error: null,
        logs: [],
      };
      return target;
    });
    return target;
  }

  remove(id: string): void {
    this.items = this.items.filter((item) => item.id !== id);
  }

  clearFinished(): void {
    this.items = this.items.filter(
      (item) => !TERMINAL_STATUSES.has(item.status),
    );
  }

  setHidden(id: string, hidden: boolean): void {
    this.items = this.items.map((item) =>
      item.id === id ? { ...item, hidden } : item,
    );
  }
}

export class TrayStoreService extends Context.Service<
  TrayStoreService,
  {
    readonly store: TrayDownloadsStore;
    readonly getAll: Effect.Effect<DownloadItem[]>;
    readonly getFinishedItems: Effect.Effect<DownloadItem[]>;
  }
>()("TrayStoreService") {}

export const makeTrayStoreServiceLive = (store = new TrayDownloadsStore()) =>
  Layer.succeed(TrayStoreService, {
    store,
    getAll: Effect.sync(() => store.getAll()),
    getFinishedItems: Effect.sync(() => store.getFinishedItems()),
  });
