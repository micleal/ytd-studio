import { Context, Effect, Layer } from "effect";
import { execFile } from "node:child_process";
import {
  type FSWatcher,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  watch,
  writeFileSync,
} from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { basename, dirname, extname, join, resolve } from "node:path";

import { AUDIO_EXTENSIONS, PLAYER_FILE_EXTENSIONS } from "../player";

export type MediaLibraryKind = "video" | "audio" | "image";

export interface MediaLibraryFolder {
  path: string;
  isDefault: boolean;
  exists: boolean;
}

export interface MediaLibraryItem {
  filepath: string;
  filename: string;
  folder: string;
  kind: MediaLibraryKind;
  size: number;
  mtimeMs: number;
  previewUrl?: string;
  storage: "local" | "cloud";
}

const IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".bmp",
  ".avif",
]);

const MAX_SCAN_DEPTH = 4;
const MAX_SCAN_ITEMS_PER_FOLDER = 5000;
const WATCH_DEBOUNCE_MS = 500;

function normalizeFolderKey(folderPath: string): string {
  return resolve(folderPath).toLowerCase();
}

function classifyMediaKind(filePath: string): MediaLibraryKind | null {
  const ext = extname(filePath).toLowerCase();
  if (AUDIO_EXTENSIONS.has(ext)) return "audio";
  if (IMAGE_EXTENSIONS.has(ext)) return "image";
  if (PLAYER_FILE_EXTENSIONS.has(ext)) return "video";
  return null;
}

function readExtraFolders(configFile: string): string[] {
  try {
    if (!existsSync(configFile)) return [];
    const raw = readFileSync(configFile, "utf-8").replace(/^\uFEFF/, "");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is string => typeof entry === "string");
  } catch {
    return [];
  }
}

function writeExtraFolders(
  configFile: string,
  folders: readonly string[],
): void {
  const dir = dirname(configFile);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  const tempPath = `${configFile}.${process.pid}.${Date.now()}.tmp`;
  try {
    writeFileSync(tempPath, JSON.stringify(folders, null, 2), "utf-8");
    renameSync(tempPath, configFile);
  } catch (error) {
    if (existsSync(tempPath)) {
      try {
        unlinkSync(tempPath);
      } catch {
        // Ignore temp cleanup failures
      }
    }
    throw error;
  }
}

function collectFolders(
  defaultFolders: readonly string[],
  extraFolders: readonly string[],
): MediaLibraryFolder[] {
  const seen = new Set<string>();
  const result: MediaLibraryFolder[] = [];

  for (const folder of defaultFolders) {
    const resolved = resolve(folder);
    const key = normalizeFolderKey(resolved);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      path: resolved,
      isDefault: true,
      exists: existsSync(resolved),
    });
  }

  for (const folder of extraFolders) {
    const resolved = resolve(folder);
    const key = normalizeFolderKey(resolved);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      path: resolved,
      isDefault: false,
      exists: existsSync(resolved),
    });
  }

  return result;
}

// Offline (0x1000) | RecallOnOpen (0x40000) | RecallOnDataAccess (0x400000)
const CLOUD_ATTRIBUTE_MASK = 0x441000;

function detectCloudOnlyFiles(folders: readonly string[]): Promise<Set<string>> {
  const cloudFiles = new Set<string>();
  if (folders.length === 0) return Promise.resolve(cloudFiles);

  const escaped = folders.map((f) => `'${f.replace(/'/g, "''")}'`).join(",");
  const script = [
    `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8`,
    `$mask = ${CLOUD_ATTRIBUTE_MASK}`,
    `foreach ($root in @(${escaped})) {`,
    `  if (Test-Path -LiteralPath $root) {`,
    `    Get-ChildItem -LiteralPath $root -File -Recurse -Depth ${MAX_SCAN_DEPTH} -ErrorAction SilentlyContinue |`,
    `      Where-Object { (([int]$_.Attributes) -band $mask) -ne 0 } |`,
    `      ForEach-Object { $_.FullName }`,
    `  }`,
    `}`,
  ].join("\n");

  return new Promise((resolvePromise) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", script],
      {
        encoding: "utf-8",
        timeout: 20000,
        windowsHide: true,
        maxBuffer: 8 * 1024 * 1024,
      },
      (error, stdout) => {
        if (!error && stdout) {
          for (const line of stdout.split(/\r?\n/)) {
            const trimmed = line.trim();
            if (trimmed) {
              cloudFiles.add(trimmed.toLowerCase());
            }
          }
        }
        resolvePromise(cloudFiles);
      },
    );
  });
}

async function scanFolder(
  rootDir: string,
  items: MediaLibraryItem[],
  seenFiles: Set<string>,
  cloudFiles: Set<string>,
  folderState: { count: number },
  depth = 0,
): Promise<void> {
  if (depth > MAX_SCAN_DEPTH || folderState.count >= MAX_SCAN_ITEMS_PER_FOLDER)
    return;
  let entries;
  try {
    entries = await readdir(rootDir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (folderState.count >= MAX_SCAN_ITEMS_PER_FOLDER) return;
    const fullPath = join(rootDir, entry.name);
    if (entry.isDirectory()) {
      await scanFolder(
        fullPath,
        items,
        seenFiles,
        cloudFiles,
        folderState,
        depth + 1,
      );
      continue;
    }
    if (!entry.isFile()) continue;

    const kind = classifyMediaKind(fullPath);
    if (!kind) continue;

    const key = fullPath.toLowerCase();
    if (seenFiles.has(key)) continue;
    seenFiles.add(key);

    try {
      const stats = await stat(fullPath);
      items.push({
        filepath: fullPath,
        filename: basename(fullPath),
        folder: rootDir,
        kind,
        size: stats.size,
        mtimeMs: stats.mtimeMs,
        storage: cloudFiles.has(key) ? "cloud" : "local",
      });
      folderState.count += 1;
    } catch {
      // Skip files that vanish or cannot be stat'd during scan
    }
  }
}

export class MediaLibraryService extends Context.Service<
  MediaLibraryService,
  {
    readonly getFolders: Effect.Effect<readonly MediaLibraryFolder[]>;
    readonly addFolder: (
      folderPath: string,
    ) => Effect.Effect<readonly MediaLibraryFolder[]>;
    readonly removeFolder: (
      folderPath: string,
    ) => Effect.Effect<readonly MediaLibraryFolder[]>;
    readonly scan: (options?: {
      readonly skipCloudCheck?: boolean;
    }) => Effect.Effect<readonly MediaLibraryItem[]>;
    readonly watch: (onChange: () => void) => Effect.Effect<() => void>;
  }
>()("MediaLibraryService") {}

export function makeMediaLibraryServiceLive(options: {
  readonly getDefaultFolders: () => readonly string[];
  readonly getConfigFile: () => string;
}) {
  const activeWatchers = new Map<string, FSWatcher>();
  const listeners = new Set<() => void>();
  let cachedCloudFiles: Set<string> | null = null;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const isRelevantWatchEvent = (filename: string | Buffer | null): boolean => {
    if (!filename) return true;
    const name = typeof filename === "string" ? filename : filename.toString();
    const ext = extname(name).toLowerCase();
    // Keep extensionless events (folders) and media files; ignore temp files (.part, .ytdl, etc.)
    return ext === "" || classifyMediaKind(name) !== null;
  };

  const notifyChange = () => {
    if (listeners.size === 0) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      for (const listener of listeners) {
        listener();
      }
    }, WATCH_DEBOUNCE_MS);
  };

  const syncWatchers = (folders: readonly MediaLibraryFolder[]) => {
    if (listeners.size === 0) return;

    const desired = new Set<string>();
    for (const folder of folders) {
      if (!folder.exists) continue;
      const key = normalizeFolderKey(folder.path);
      desired.add(key);
      if (activeWatchers.has(key)) continue;
      try {
        const watcher = watch(
          folder.path,
          { recursive: true },
          (_eventType, filename) => {
            if (isRelevantWatchEvent(filename)) {
              notifyChange();
            }
          },
        );
        watcher.on("error", () => {
          watcher.close();
          activeWatchers.delete(key);
        });
        activeWatchers.set(key, watcher);
      } catch {
        // Ignore folders that cannot be watched on this platform/filesystem
      }
    }

    for (const [key, watcher] of activeWatchers) {
      if (!desired.has(key)) {
        watcher.close();
        activeWatchers.delete(key);
      }
    }
  };

  const stopAllWatchers = () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    for (const watcher of activeWatchers.values()) {
      watcher.close();
    }
    activeWatchers.clear();
  };

  const getFoldersEffect = Effect.sync(() =>
    collectFolders(
      options.getDefaultFolders(),
      readExtraFolders(options.getConfigFile()),
    ),
  );

  return Layer.succeed(MediaLibraryService, {
    getFolders: getFoldersEffect,
    addFolder: (folderPath) =>
      Effect.sync(() => {
        const configFile = options.getConfigFile();
        const defaults = options.getDefaultFolders();
        const current = readExtraFolders(configFile);
        const resolved = resolve(folderPath);
        const key = normalizeFolderKey(resolved);
        const alreadyPresent =
          defaults.some((d) => normalizeFolderKey(d) === key) ||
          current.some((c) => normalizeFolderKey(c) === key);

        const next = alreadyPresent ? current : [...current, resolved];
        if (!alreadyPresent) {
          writeExtraFolders(configFile, next);
        }
        const folders = collectFolders(defaults, next);
        syncWatchers(folders);
        return folders;
      }),
    removeFolder: (folderPath) =>
      Effect.sync(() => {
        const configFile = options.getConfigFile();
        const defaults = options.getDefaultFolders();
        const current = readExtraFolders(configFile);
        const targetKey = normalizeFolderKey(folderPath);
        const next = current.filter(
          (entry) => normalizeFolderKey(entry) !== targetKey,
        );
        if (next.length !== current.length) {
          writeExtraFolders(configFile, next);
        }
        const folders = collectFolders(defaults, next);
        syncWatchers(folders);
        return folders;
      }),
    scan: (scanOptions) =>
      Effect.promise(async () => {
        const folders = collectFolders(
          options.getDefaultFolders(),
          readExtraFolders(options.getConfigFile()),
        );
        const existingPaths = folders.filter((f) => f.exists).map((f) => f.path);
        const cloudFiles =
          scanOptions?.skipCloudCheck && cachedCloudFiles !== null
            ? cachedCloudFiles
            : await detectCloudOnlyFiles(existingPaths);
        cachedCloudFiles = cloudFiles;
        const items: MediaLibraryItem[] = [];
        const seenFiles = new Set<string>();
        for (const folderPath of existingPaths) {
          await scanFolder(folderPath, items, seenFiles, cloudFiles, {
            count: 0,
          });
        }
        return items;
      }),
    watch: (onChange) =>
      Effect.sync(() => {
        listeners.add(onChange);
        syncWatchers(
          collectFolders(
            options.getDefaultFolders(),
            readExtraFolders(options.getConfigFile()),
          ),
        );
        return () => {
          listeners.delete(onChange);
          if (listeners.size === 0) {
            stopAllWatchers();
          }
        };
      }),
  });
}
