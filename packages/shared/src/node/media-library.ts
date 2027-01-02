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
import { DeleteFrom } from "../schemas";

export type MediaLibraryKind = "video" | "audio" | "image";

export interface MediaLibraryFolder {
  path: string;
  isDefault: boolean;
  exists: boolean;
}

export interface MediaLibraryItem {
  filepath: string;
  filename: string;
  title?: string;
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
const DIR_CONCURRENCY = 16;
const STAT_CONCURRENCY = 64;
const TITLE_PROBE_CONCURRENCY = 4;
const TITLE_PROBE_TIMEOUT_MS = 5000;
const WATCH_DEBOUNCE_MS = 500;

const ALL_MEDIA_EXTENSIONS = new Set([
  ...AUDIO_EXTENSIONS,
  ...IMAGE_EXTENSIONS,
  ...PLAYER_FILE_EXTENSIONS,
]);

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

function excludedItemsFile(configFile: string): string {
  return join(dirname(configFile), "library-excluded.json");
}

function readExcludedItems(configFile: string): string[] {
  try {
    const file = excludedItemsFile(configFile);
    if (!existsSync(file)) return [];
    const raw = readFileSync(file, "utf-8").replace(/^\uFEFF/, "");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is string => typeof entry === "string");
  } catch {
    return [];
  }
}

function writeExcludedItems(
  configFile: string,
  items: readonly string[],
): void {
  const file = excludedItemsFile(configFile);
  const dir = dirname(file);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  const tempPath = `${file}.${process.pid}.${Date.now()}.tmp`;
  try {
    writeFileSync(tempPath, JSON.stringify(items, null, 2), "utf-8");
    renameSync(tempPath, file);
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

function detectCloudOnlyFiles(
  folders: readonly string[],
): Promise<Set<string>> {
  const cloudFiles = new Set<string>();
  if (process.platform !== "win32" || folders.length === 0) {
    return Promise.resolve(cloudFiles);
  }

  const escapedRoots = folders
    .map((f) => `'${f.replace(/'/g, "''")}'`)
    .join(",");
  const escapedExts = [...ALL_MEDIA_EXTENSIONS]
    .map((ext) => `'${ext}'`)
    .join(",");
  // Avoid PowerShell's Get-ChildItem pipeline overhead on large OneDrive folders
  const script = [
    `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8`,
    `$mask = ${CLOUD_ATTRIBUTE_MASK}`,
    `$exts = [System.Collections.Generic.HashSet[string]]::new([string[]]@(${escapedExts}), [System.StringComparer]::OrdinalIgnoreCase)`,
    `$stack = [System.Collections.Generic.Stack[object]]::new()`,
    `$sb = [System.Text.StringBuilder]::new()`,
    `foreach ($root in @(${escapedRoots})) {`,
    `  if ([System.IO.Directory]::Exists($root)) {`,
    `    $stack.Push([pscustomobject]@{ Path = $root; Depth = 0 })`,
    `  }`,
    `}`,
    `while ($stack.Count -gt 0) {`,
    `  $item = $stack.Pop()`,
    `  $di = [System.IO.DirectoryInfo]::new($item.Path)`,
    `  try {`,
    `    foreach ($f in $di.EnumerateFileSystemInfos()) {`,
    `      if (($f.Attributes -band [System.IO.FileAttributes]::Directory) -ne 0) {`,
    `        if ($item.Depth -lt ${MAX_SCAN_DEPTH}) {`,
    `          $stack.Push([pscustomobject]@{ Path = $f.FullName; Depth = $item.Depth + 1 })`,
    `        }`,
    `      } elseif ($exts.Contains($f.Extension) -and (([int]$f.Attributes) -band $mask) -ne 0) {`,
    `        [void]$sb.AppendLine($f.FullName)`,
    `      }`,
    `    }`,
    `  } catch {}`,
    `}`,
    `[Console]::Write($sb.ToString())`,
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

async function scanFolder(rootDir: string): Promise<MediaLibraryItem[]> {
  const items: MediaLibraryItem[] = [];
  const queue: Array<{ dir: string; depth: number }> = [
    { dir: rootDir, depth: 0 },
  ];

  while (queue.length > 0 && items.length < MAX_SCAN_ITEMS_PER_FOLDER) {
    const batch = queue.splice(0, DIR_CONCURRENCY);
    const readResults = await Promise.all(
      batch.map(async ({ dir, depth }) => {
        try {
          const entries = await readdir(dir, { withFileTypes: true });
          return { dir, depth, entries };
        } catch {
          return null;
        }
      }),
    );

    const candidates: Array<{
      fullPath: string;
      folder: string;
      kind: MediaLibraryKind;
    }> = [];

    for (const result of readResults) {
      if (!result) continue;
      for (const entry of result.entries) {
        const fullPath = join(result.dir, entry.name);
        if (entry.isDirectory()) {
          if (result.depth < MAX_SCAN_DEPTH) {
            queue.push({ dir: fullPath, depth: result.depth + 1 });
          }
          continue;
        }
        if (!entry.isFile()) continue;

        const kind = classifyMediaKind(fullPath);
        if (!kind) continue;
        candidates.push({ fullPath, folder: result.dir, kind });
      }
    }

    for (
      let i = 0;
      i < candidates.length && items.length < MAX_SCAN_ITEMS_PER_FOLDER;
      i += STAT_CONCURRENCY
    ) {
      const remaining = MAX_SCAN_ITEMS_PER_FOLDER - items.length;
      const slice = candidates.slice(
        i,
        i + Math.min(STAT_CONCURRENCY, remaining),
      );
      const statResults = await Promise.all(
        slice.map(async (candidate) => {
          try {
            const stats = await stat(candidate.fullPath);
            return {
              filepath: candidate.fullPath,
              filename: basename(candidate.fullPath),
              folder: candidate.folder,
              kind: candidate.kind,
              size: stats.size,
              mtimeMs: stats.mtimeMs,
              storage: "local" as const,
            };
          } catch {
            // Skip files that vanish or cannot be stat'd during scan
            return null;
          }
        }),
      );

      for (const item of statResults) {
        if (item && items.length < MAX_SCAN_ITEMS_PER_FOLDER) {
          items.push(item);
        }
      }
    }
  }

  return items;
}

interface CachedTitleEntry {
  mtimeMs: number;
  size: number;
  title: string | undefined;
}

const titleCache = new Map<string, CachedTitleEntry>();

function probeMediaTitle(filepath: string): Promise<string | undefined> {
  return new Promise((resolvePromise) => {
    execFile(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format_tags=title",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        filepath,
      ],
      { windowsHide: true, timeout: TITLE_PROBE_TIMEOUT_MS },
      (error, stdout) => {
        if (error) {
          resolvePromise(undefined);
          return;
        }
        const trimmed = stdout.trim();
        resolvePromise(trimmed.length > 0 ? trimmed : undefined);
      },
    );
  });
}

async function populateMediaTitles(items: MediaLibraryItem[]): Promise<void> {
  const pending: Array<{ item: MediaLibraryItem; key: string }> = [];

  for (const item of items) {
    if (item.title || item.storage === "cloud" || item.kind === "image") {
      continue;
    }
    const key = item.filepath.toLowerCase();
    const cached = titleCache.get(key);
    if (
      cached &&
      cached.mtimeMs === item.mtimeMs &&
      cached.size === item.size
    ) {
      if (cached.title) {
        item.title = cached.title;
      }
      continue;
    }
    pending.push({ item, key });
  }

  for (let i = 0; i < pending.length; i += TITLE_PROBE_CONCURRENCY) {
    const slice = pending.slice(i, i + TITLE_PROBE_CONCURRENCY);
    await Promise.all(
      slice.map(async ({ item, key }) => {
        const title = await probeMediaTitle(item.filepath);
        titleCache.set(key, {
          mtimeMs: item.mtimeMs,
          size: item.size,
          title,
        });
        if (title) {
          item.title = title;
        }
      }),
    );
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
    readonly deleteItem: (
      filepath: string,
      from: DeleteFrom,
    ) => Effect.Effect<boolean>;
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
        const existingPaths = folders
          .filter((f) => f.exists)
          .map((f) => f.path);
        const cloudFilesPromise =
          scanOptions?.skipCloudCheck && cachedCloudFiles !== null
            ? Promise.resolve(cachedCloudFiles)
            : detectCloudOnlyFiles(existingPaths);
        const perFolderItemsPromise = Promise.all(
          existingPaths.map((folderPath) => scanFolder(folderPath)),
        );
        const [cloudFiles, perFolderItems] = await Promise.all([
          cloudFilesPromise,
          perFolderItemsPromise,
        ]);
        cachedCloudFiles = cloudFiles;

        const excluded = new Set(
          readExcludedItems(options.getConfigFile()).map((p) =>
            normalizeFolderKey(p),
          ),
        );
        const items: MediaLibraryItem[] = [];
        const seenFiles = new Set<string>();
        for (const folderItems of perFolderItems) {
          for (const item of folderItems) {
            const key = item.filepath.toLowerCase();
            if (seenFiles.has(key) || excluded.has(key)) continue;
            seenFiles.add(key);
            items.push({
              ...item,
              storage: cloudFiles.has(key) ? "cloud" : "local",
            });
          }
        }
        await populateMediaTitles(items);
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
    deleteItem: (filepath, from) =>
      Effect.sync(() => {
        const key = normalizeFolderKey(filepath);
        if (from === "disk") {
          try {
            unlinkSync(filepath);
            titleCache.delete(key);
            notifyChange();
            return true;
          } catch (e) {
            console.error(`Failed to delete file from disk: ${filepath}`, e);
            return false;
          }
        }
        if (from === "library") {
          try {
            const configFile = options.getConfigFile();
            const current = readExcludedItems(configFile);
            if (!current.some((p) => normalizeFolderKey(p) === key)) {
              writeExcludedItems(configFile, [...current, resolve(filepath)]);
            }
            titleCache.delete(key);
            notifyChange();
            return true;
          } catch (e) {
            console.error(`Failed to remove file from library: ${filepath}`, e);
            return false;
          }
        }
        console.error(`Unknown deletion source: ${from}`);
        return false;
      }),
  });
}
