import { Cloud, FolderOpen, Play } from "lucide-react";

import type { MediaLibraryItem } from "@ytd/shared/node";
import { Badge, Button } from "@ytd/ui";

import {
  formatBytes,
  getExtension,
  getFolderName,
  getTitle,
} from "@/lib/utils";

import { MediaThumbnail } from "./MediaThumbnail";

export type LibraryItemLayout = "grid" | "list";

export interface LibraryItemProps {
  layout: LibraryItemLayout;
  item: MediaLibraryItem;
  handleOpenItem: (item: MediaLibraryItem) => void;
}

export function LibraryItem({
  layout,
  item,
  handleOpenItem,
}: LibraryItemProps) {
  const displayTitle = item.title?.trim() || getTitle(item.filename);

  if (layout === "grid") {
    return (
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
            <p className="truncate text-xs font-medium" title={displayTitle}>
              {displayTitle}
            </p>
            <p className="text-muted-foreground mt-0.5 truncate text-[11px]">
              {formatBytes(item.size)} · {getFolderName(item.folder)}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            title="Show in folder"
            onClick={() => void window.api.showInFolder(item.filepath)}
          >
            <FolderOpen className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    );
  } else if (layout === "list") {
    return (
      <div
        key={item.filepath}
        className="group hover:bg-muted/40 flex items-center gap-3 px-3 py-2.5 transition-colors"
      >
        <div className="h-10 w-16 shrink-0 overflow-hidden rounded-md border">
          <MediaThumbnail item={item} compact />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{displayTitle}</p>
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
            onClick={() => void window.api.showInFolder(item.filepath)}
          >
            <FolderOpen className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    );
  }
}
