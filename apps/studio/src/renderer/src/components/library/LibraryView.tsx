import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  ArrowLeft,
  Cloud,
  Film,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Music,
  Play,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import type {
  MediaLibraryFolder,
  MediaLibraryItem,
  MediaLibraryKind,
} from "@ytd/shared/node";
import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";
import { Input } from "@ytd/ui/components/input";
import { ScrollArea } from "@ytd/ui/components/scroll-area";
import { Skeleton } from "@ytd/ui/components/skeleton";

interface LibraryViewProps {
  onBack: () => void;
}

type KindFilter = "all" | MediaLibraryKind;
type StorageFilter = "all" | "local" | "cloud";
type ViewMode = "grid" | "list";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unitIndex]}`;
}

function getExtension(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot >= 0 ? filename.slice(dot + 1).toUpperCase() : "FILE";
}

function getTitle(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot > 0 ? filename.slice(0, dot) : filename;
}

function getFolderName(folderPath: string): string {
  const parts = folderPath.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? folderPath;
}

function MediaThumbnail({
  item,
  compact = false,
}: {
  item: MediaLibraryItem;
  compact?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (item.previewUrl && !imgFailed) {
    return (
      <img
        src={item.previewUrl}
        alt={item.filename}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
      />
    );
  }

  const iconClass = compact ? "h-4 w-4" : "h-8 w-8";
  const bgClass =
    item.kind === "video"
      ? "from-sky-500/20 via-indigo-500/15 to-background"
      : item.kind === "audio"
        ? "from-emerald-500/20 via-teal-500/15 to-background"
        : "from-amber-500/20 via-orange-500/15 to-background";

  return (
    <div
      className={`flex h-full w-full items-center justify-center bg-linear-to-br ${bgClass}`}
    >
      {item.kind === "audio" ? (
        <Music className={`${iconClass} text-emerald-500/80`} />
      ) : item.kind === "image" ? (
        <ImageIcon className={`${iconClass} text-amber-500/80`} />
      ) : (
        <Film className={`${iconClass} text-sky-500/80`} />
      )}
    </div>
  );
}

function LibrarySkeleton({ viewMode }: { viewMode: ViewMode }) {
  const placeholders = Array.from({ length: 10 }, (_, index) => index);

  if (viewMode === "list") {
    return (
      <div
        aria-label="Scanning media folders"
        className="bg-card divide-y overflow-hidden rounded-xl border"
      >
        {placeholders.map((key) => (
          <div key={key} className="flex items-center gap-3 px-3 py-2.5">
            <Skeleton className="h-10 w-16 shrink-0 rounded-md" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-3/5" />
            </div>
            <Skeleton className="hidden h-5 w-12 rounded-full sm:block" />
            <Skeleton className="hidden h-3.5 w-16 sm:block" />
            <div className="flex shrink-0 items-center gap-1">
              <Skeleton className="h-7 w-7 rounded-md" />
              <Skeleton className="h-7 w-7 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      aria-label="Scanning media folders"
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
    >
      {placeholders.map((key) => (
        <div
          key={key}
          className="bg-card flex flex-col overflow-hidden rounded-xl border"
        >
          <Skeleton className="aspect-16/10 w-full rounded-none" />
          <div className="flex items-start justify-between gap-2 p-2.5">
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="h-3 w-3/5" />
            </div>
            <Skeleton className="h-6 w-6 shrink-0 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

const RENDER_PAGE_SIZE = 120;

export function LibraryView({ onBack }: LibraryViewProps) {
  const [folders, setFolders] = useState<MediaLibraryFolder[]>([]);
  const [items, setItems] = useState<MediaLibraryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<KindFilter>("all");
  const [storageFilter, setStorageFilter] = useState<StorageFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(RENDER_PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const refresh = useCallback(async (options?: { skipCloudCheck?: boolean }) => {
    setLoading(true);
    try {
      const [nextFolders, nextItems] = await Promise.all([
        window.api.getLibraryFolders(),
        window.api.scanLibrary(options),
      ]);
      setFolders(nextFolders);
      setItems(nextItems);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh({ skipCloudCheck: true });
    return window.api.onLibraryChanged(() => {
      void refresh({ skipCloudCheck: true });
    });
  }, [refresh]);

  const handleAddFolder = async () => {
    const selected = await window.api.selectDirectory();
    if (!selected) return;
    await window.api.addLibraryFolder(selected);
    await refresh();
  };

  const handleRemoveFolder = async (folderPath: string) => {
    await window.api.removeLibraryFolder(folderPath);
    await refresh();
  };

  const handleOpenItem = (item: MediaLibraryItem) => {
    if (item.kind === "image") {
      void window.api.openPath(item.filepath);
      return;
    }
    void window.api.runPlayer(item.filepath);
  };

  const counts = useMemo(() => {
    let video = 0;
    let audio = 0;
    let image = 0;
    let cloud = 0;
    for (const item of items) {
      if (item.kind === "video") video += 1;
      else if (item.kind === "audio") audio += 1;
      else image += 1;
      if (item.storage === "cloud") cloud += 1;
    }
    return { all: items.length, video, audio, image, cloud };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "all" && item.kind !== filter) return false;
      if (storageFilter !== "all" && item.storage !== storageFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.filename.toLowerCase().includes(q) ||
        item.folder.toLowerCase().includes(q)
      );
    });
  }, [items, filter, storageFilter, query]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount],
  );
  const hasMore = visibleCount < filteredItems.length;

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => prev + RENDER_PAGE_SIZE);
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, visibleItems.length]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="bg-background/95 shrink-0 border-b px-6 py-4 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" onClick={onBack}>
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Back
              </Button>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight">
                  Media Library
                </h2>
                <Badge variant="secondary">{filteredItems.length}</Badge>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-48 sm:w-64">
                <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2" />
                <Input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisibleCount(RENDER_PAGE_SIZE);
                  }}
                  placeholder="Search library..."
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <div className="bg-muted/60 flex items-center rounded-md border p-0.5">
                <Button
                  variant={viewMode === "grid" ? "secondary" : "ghost"}
                  size="icon-xs"
                  title="Grid view"
                  onClick={() => setViewMode("grid")}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant={viewMode === "list" ? "secondary" : "ghost"}
                  size="icon-xs"
                  title="List view"
                  onClick={() => setViewMode("list")}
                >
                  <List className="h-3.5 w-3.5" />
                </Button>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleAddFolder()}
              >
                <FolderPlus className="mr-1.5 h-4 w-4" />
                Add Folder
              </Button>

              <Button
                variant="outline"
                size="sm"
                disabled={loading}
                onClick={() => void refresh()}
              >
                <RefreshCw
                  className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  ["all", `All (${counts.all})`],
                  ["video", `Video (${counts.video})`],
                  ["audio", `Audio (${counts.audio})`],
                  ["image", `Image (${counts.image})`],
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={value}
                  variant={filter === value ? "default" : "ghost"}
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => {
                    setFilter(value);
                    setVisibleCount(RENDER_PAGE_SIZE);
                  }}
                >
                  {label}
                </Button>
              ))}
              {counts.cloud > 0 && (
                <div className="bg-muted/60 ml-2 flex items-center rounded-md border p-0.5">
                  {(
                    [
                      ["all", "All"],
                      ["local", "Local"],
                      ["cloud", `Cloud (${counts.cloud})`],
                    ] as const
                  ).map(([value, label]) => (
                    <Button
                      key={value}
                      variant={storageFilter === value ? "secondary" : "ghost"}
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() => {
                        setStorageFilter(value);
                        setVisibleCount(RENDER_PAGE_SIZE);
                      }}
                    >
                      {value === "cloud" && (
                        <Cloud className="mr-1 h-3 w-3 text-sky-500" />
                      )}
                      {label}
                    </Button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {folders.map((folder) => (
                <div
                  key={folder.path}
                  className="bg-muted/50 flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px]"
                  title={folder.path}
                >
                  <FolderOpen className="text-muted-foreground h-3 w-3 shrink-0" />
                  <span className="max-w-36 truncate">
                    {getFolderName(folder.path)}
                  </span>
                  {folder.isDefault ? (
                    <span className="text-muted-foreground text-[10px]">
                      default
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleRemoveFolder(folder.path)}
                      aria-label={`Remove ${folder.path}`}
                      className="text-muted-foreground hover:text-foreground rounded-full"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                  {!folder.exists && (
                    <span className="text-destructive text-[10px] font-medium">
                      missing
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <ScrollArea className="min-h-0 flex-1">
        <div className="mx-auto h-full max-w-6xl px-6 py-6">
          {loading && items.length === 0 ? (
            <LibrarySkeleton viewMode={viewMode} />
          ) : filteredItems.length === 0 ? (
            <div className="text-muted-foreground py-16 text-center text-sm">
              No media files found matching the current filter.
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {visibleItems.map((item) => (
                <div
                  key={item.filepath}
                  className="group bg-card hover:border-primary/40 flex flex-col overflow-hidden rounded-xl border transition-colors"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenItem(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenItem(item);
                      }
                    }}
                    className="relative aspect-16/10 cursor-pointer overflow-hidden border-b"
                  >
                    <MediaThumbnail item={item} />
                    {item.storage === "cloud" && (
                      <span
                        title="Cloud-only file (not downloaded locally)"
                        className="bg-background/85 absolute top-2 left-2 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-sky-500 backdrop-blur-sm"
                      >
                        <Cloud className="h-3 w-3" />
                        Cloud
                      </span>
                    )}
                    <span className="bg-background/80 text-foreground absolute top-2 right-2 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium backdrop-blur-sm">
                      {getExtension(item.filename)}
                    </span>
                    <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all group-hover:bg-black/35 group-hover:opacity-100">
                      <span className="bg-primary text-primary-foreground flex h-9 w-9 items-center justify-center rounded-full shadow-md">
                        <Play className="ml-0.5 h-4 w-4" />
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start justify-between gap-2 p-2.5">
                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate text-xs font-medium"
                        title={item.filename}
                      >
                        {getTitle(item.filename)}
                      </p>
                      <p className="text-muted-foreground mt-0.5 truncate text-[11px]">
                        {formatBytes(item.size)} · {getFolderName(item.folder)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      title="Show in folder"
                      onClick={() =>
                        void window.api.showInFolder(item.filepath)
                      }
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-card divide-y overflow-hidden rounded-xl border">
              {visibleItems.map((item) => (
                <div
                  key={item.filepath}
                  className="group hover:bg-muted/40 flex items-center gap-3 px-3 py-2.5 transition-colors"
                >
                  <div className="h-10 w-16 shrink-0 overflow-hidden rounded-md border">
                    <MediaThumbnail item={item} compact />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {getTitle(item.filename)}
                    </p>
                    <p className="text-muted-foreground truncate text-xs">
                      {item.folder}
                    </p>
                  </div>
                  {item.storage === "cloud" && (
                    <Badge
                      variant="outline"
                      className="border-sky-500/40 text-[10px] text-sky-500"
                    >
                      <Cloud className="mr-1 h-3 w-3" />
                      Cloud
                    </Badge>
                  )}
                  <Badge
                    variant="secondary"
                    className="hidden font-mono text-[10px] sm:inline-flex"
                  >
                    {getExtension(item.filename)}
                  </Badge>
                  <span className="text-muted-foreground hidden w-20 text-right text-xs sm:inline">
                    {formatBytes(item.size)}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title={item.kind === "image" ? "Open image" : "Play"}
                      onClick={() => handleOpenItem(item)}
                    >
                      <Play className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Show in folder"
                      onClick={() =>
                        void window.api.showInFolder(item.filepath)
                      }
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {hasMore && (
            <div
              ref={sentinelRef}
              className="flex justify-center pt-6 pb-2"
            >
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setVisibleCount((prev) => prev + RENDER_PAGE_SIZE)
                }
              >
                Load more ({filteredItems.length - visibleItems.length}{" "}
                remaining)
              </Button>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
