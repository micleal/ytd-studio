import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  ArrowLeft,
  Cloud,
  FolderOpen,
  FolderPlus,
  LayoutGrid,
  List,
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

import { getFolderName } from "@/lib/utils";

import { LibraryContextMenu } from "./LibraryContextMenu";
import { LibraryItem } from "./LibraryItem";

interface LibraryViewProps {
  onBack: () => void;
}

type KindFilter = "all" | MediaLibraryKind;
type StorageFilter = "all" | "local" | "cloud";
type ViewMode = "grid" | "list";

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
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<KindFilter>("all");
  const [storageFilter, setStorageFilter] = useState<StorageFilter>("local");
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(RENDER_PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const refresh = useCallback(
    async (options?: { skipCloudCheck?: boolean }) => {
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
    },
    [],
  );

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const [nextFolders, nextItems] = await Promise.all([
          window.api.getLibraryFolders(),
          window.api.scanLibrary({ skipCloudCheck: true }),
        ]);
        if (!active) return;
        setFolders(nextFolders);
        setItems(nextItems);
      } finally {
        if (active) setLoading(false);
      }
    })();

    const unsubscribe = window.api.onLibraryChanged(() => {
      void refresh({ skipCloudCheck: true });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [refresh]);

  const handleAddFolder = async () => {
    const selected = await window.api.selectDirectory();
    if (!selected) return;
    await window.api.addLibraryFolder(selected);
    await refresh();
  };

  const handleRemoveFolder = async (folderPath: string) => {
    await window.api.removeLibraryFolder(folderPath);
    if (selectedFolder === folderPath) {
      setSelectedFolder(null);
    }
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
    const selected = selectedFolder
      ? selectedFolder.replace(/[\\/]+$/, "").toLowerCase()
      : null;
    return items.filter((item) => {
      if (selected) {
        const folder = item.folder.replace(/[\\/]+$/, "").toLowerCase();
        if (
          folder !== selected &&
          !folder.startsWith(`${selected}/`) &&
          !folder.startsWith(`${selected}\\`)
        ) {
          return false;
        }
      }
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
  }, [items, filter, storageFilter, selectedFolder, query]);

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
              {folders.map((folder) => {
                const isSelected = selectedFolder === folder.path;
                return (
                  <div
                    key={folder.path}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted/50 hover:bg-muted"
                    }`}
                    title={folder.path}
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setSelectedFolder((prev) =>
                          prev === folder.path ? null : folder.path,
                        );
                        setVisibleCount(RENDER_PAGE_SIZE);
                      }}
                      className="flex cursor-pointer items-center gap-1.5"
                    >
                      <FolderOpen
                        className={`h-3 w-3 shrink-0 ${
                          isSelected
                            ? "text-primary-foreground"
                            : "text-muted-foreground"
                        }`}
                      />
                      <span className="max-w-36 truncate">
                        {getFolderName(folder.path)}
                      </span>
                      {folder.isDefault && (
                        <span
                          className={`text-[10px] ${
                            isSelected
                              ? "text-primary-foreground/80"
                              : "text-muted-foreground"
                          }`}
                        >
                          default
                        </span>
                      )}
                    </button>
                    {!folder.isDefault && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveFolder(folder.path)}
                        aria-label={`Remove ${folder.path}`}
                        className={`cursor-pointer rounded-full ${
                          isSelected
                            ? "text-primary-foreground/80 hover:text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {!folder.exists && (
                      <span
                        className={`text-[10px] font-medium ${
                          isSelected
                            ? "text-primary-foreground"
                            : "text-destructive"
                        }`}
                      >
                        missing
                      </span>
                    )}
                  </div>
                );
              })}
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
                <LibraryContextMenu
                  key={item.filepath}
                  item={item}
                  cloud={item.storage === "cloud"}
                  handleOpenItem={handleOpenItem}
                  layout="grid"
                >
                  <LibraryItem
                    layout="grid"
                    item={item}
                    handleOpenItem={handleOpenItem}
                  />
                </LibraryContextMenu>
              ))}
            </div>
          ) : (
            <div className="bg-card divide-y overflow-hidden rounded-xl border">
              {visibleItems.map((item) => (
                <LibraryContextMenu
                  key={item.filepath}
                  cloud={item.storage === "cloud"}
                  item={item}
                  layout="list"
                  handleOpenItem={handleOpenItem}
                >
                  <LibraryItem
                    layout="list"
                    item={item}
                    handleOpenItem={handleOpenItem}
                  />
                </LibraryContextMenu>
              ))}
            </div>
          )}
          {hasMore && (
            <div ref={sentinelRef} className="flex justify-center pt-6 pb-2">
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
