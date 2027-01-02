import { useEffect, useRef, useState } from "react";

import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Download, GripVertical, X } from "lucide-react";

import type { DownloadItem } from "@ytd/shared";
import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";
import { Progress } from "@ytd/ui/components/progress";
import { ScrollArea } from "@ytd/ui/components/scroll-area";

interface ActiveDownloadsPopupProps {
  downloads: DownloadItem[];
  savedQueue: DownloadItem[];
  onSavedQueueChange: (next: DownloadItem[]) => void;
  onDownloadQueue: () => void;
  canDownload: boolean;
}

function SortableQueueRow({
  item,
  onRemove,
}: {
  item: DownloadItem;
  onRemove: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`bg-background/95 flex items-center gap-1.5 px-2 py-1.5 ${
        isDragging ? "z-10 shadow-sm" : ""
      }`}
    >
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground shrink-0 cursor-grab touch-none active:cursor-grabbing"
        aria-label={`Reorder ${item.title}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <p className="line-clamp-1 min-w-0 flex-1 text-xs font-medium">
        {item.title}
      </p>
      <span className="text-muted-foreground hidden max-w-20 shrink-0 truncate text-[10px] sm:inline">
        {item.uploader}
      </span>
      <Button
        variant="ghost"
        size="icon-xs"
        className="h-5 w-5 shrink-0"
        aria-label={`Remove ${item.title} from queue`}
        onClick={() => onRemove(item.id)}
      >
        <X className="h-3 w-3" />
      </Button>
    </div>
  );
}

export function ActiveDownloadsPopup({
  downloads,
  savedQueue,
  onSavedQueueChange,
  onDownloadQueue,
  canDownload,
}: ActiveDownloadsPopupProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = savedQueue.findIndex((item) => item.id === active.id);
    const newIndex = savedQueue.findIndex((item) => item.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onSavedQueueChange(arrayMove(savedQueue, oldIndex, newIndex));
  };

  const handleRemoveQueueItem = (id: string) => {
    onSavedQueueChange(savedQueue.filter((item) => item.id !== id));
  };

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const totalCount = downloads.length + savedQueue.length;
  if (totalCount === 0) return null;

  return (
    <div ref={containerRef} className="fixed bottom-4 left-4 z-50">
      {open ? (
        <div className="bg-background/95 animate-in fade-in-0 slide-in-from-bottom-2 w-80 overflow-hidden rounded-xl border shadow-lg backdrop-blur-sm duration-200 ease-out">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <div className="flex items-center gap-2">
              <Download className="text-primary h-3.5 w-3.5" />
              <span className="text-xs font-semibold">Downloads</span>
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                {totalCount}
              </Badge>
            </div>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Close active downloads"
              onClick={() => setOpen(false)}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
          <ScrollArea className="max-h-72">
            {savedQueue.length > 0 && (
              <div>
                <div className="text-muted-foreground flex items-center justify-between px-3 pt-2 pb-1 text-[10px] font-medium tracking-wide uppercase">
                  <span>
                    Queue{" "}
                    <span className="tabular-nums">({savedQueue.length})</span>
                  </span>
                  <Button
                    variant="ghost"
                    size="xs"
                    className="h-5 gap-1 px-1.5 text-[10px] normal-case"
                    disabled={!canDownload}
                    onClick={onDownloadQueue}
                  >
                    <Download className="h-3 w-3" />
                    Download
                  </Button>
                </div>
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={savedQueue.map((item) => item.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="divide-y">
                      {savedQueue.map((item) => (
                        <SortableQueueRow
                          key={item.id}
                          item={item}
                          onRemove={handleRemoveQueueItem}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              </div>
            )}
            {savedQueue.length > 0 && downloads.length > 0 && (
              <div className="border-t" />
            )}
            {downloads.length > 0 && (
              <div>
                <div className="text-muted-foreground flex items-center justify-between px-3 pt-2.5 pb-1 text-[10px] font-medium tracking-wide uppercase">
                  <span>Downloading</span>
                  <span className="tabular-nums">{downloads.length}</span>
                </div>
                <div className="divide-y">
                  {downloads.map((item) => (
                    <div key={item.id} className="space-y-1.5 px-3 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-1 text-xs font-medium">
                          {item.title}
                        </p>
                        <span className="text-muted-foreground shrink-0 text-[10px] tabular-nums">
                          {Math.round(item.progress)}%
                        </span>
                      </div>
                      <Progress value={item.progress} className="h-1.5" />
                      <div className="text-muted-foreground flex items-center justify-between gap-2 text-[10px]">
                        <span className="capitalize">
                          {item.status.replace("-", " ")}
                        </span>
                        <span className="truncate tabular-nums">
                          {[item.speed, item.eta && `ETA ${item.eta}`]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ScrollArea>
        </div>
      ) : (
        <Button
          size="icon"
          variant="outline"
          className="bg-background/95 relative h-10 w-10 rounded-full shadow-lg backdrop-blur-sm"
          aria-label={`Show ${totalCount} download${totalCount === 1 ? "" : "s"}`}
          onClick={() => setOpen(true)}
        >
          <Download className="h-4 w-4" />
          <Badge
            variant="default"
            className="absolute -top-1 -right-1 h-4 min-w-4 justify-center px-1 text-[10px]"
          >
            {totalCount}
          </Badge>
        </Button>
      )}
    </div>
  );
}
