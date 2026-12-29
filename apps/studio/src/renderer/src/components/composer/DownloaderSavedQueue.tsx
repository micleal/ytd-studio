import type { DragEndEvent } from "@dnd-kit/core";

import type { Dispatch, SetStateAction } from "react";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ChevronDown,
  ChevronRight,
  Download,
  GripVertical,
} from "lucide-react";

import type { DownloadItem } from "@ytd/shared";
import { Badge } from "@ytd/ui/components/badge";
import { Button } from "@ytd/ui/components/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@ytd/ui/components/card";
import { Checkbox } from "@ytd/ui/components/checkbox";
import { Label } from "@ytd/ui/components/label";
import { Switch } from "@ytd/ui/components/switch";

interface SortableQueueItemProps {
  item: DownloadItem;
  index: number;
  onToggleHidden: (id: string, hidden: boolean) => void;
  onRemove: (id: string) => void;
}

function SortableQueueItem({
  item,
  index,
  onToggleHidden,
  onRemove,
}: SortableQueueItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`bg-muted/20 flex items-center gap-2 rounded-md border px-2 py-1 ${
        isDragging
          ? "border-primary bg-accent/50 z-10 opacity-80 shadow-sm"
          : ""
      }`}
    >
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground cursor-grab touch-none active:cursor-grabbing"
        aria-label={`Reorder ${item.title}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4 shrink-0" aria-hidden="true" />
      </button>
      <span className="text-muted-foreground w-5 shrink-0 text-center text-[11px]">
        {index + 1}
      </span>
      {item.thumbnail && (
        <img
          src={item.thumbnail}
          alt=""
          className="h-8 w-14 shrink-0 rounded object-cover"
        />
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-medium">{item.title}</div>
        <div className="text-muted-foreground truncate text-[11px]">
          {item.uploader}
        </div>
      </div>
      <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
        Queued
      </Badge>
      <Badge variant="outline" className="capitalize">
        {item.options.videoQuality}
      </Badge>
      <Badge variant="outline" className="uppercase">
        {item.options.videoFormat}
      </Badge>
      {item.options.embedSubtitles &&
        (item.options.subtitleTracks?.length ?? 0) > 0 && (
          <Badge
            variant="secondary"
            className="max-w-40 truncate px-1.5 py-0 text-[10px]"
          >
            Subs:{" "}
            {item.options.subtitleTracks
              ?.map((track) => track.language)
              .join(", ")}
          </Badge>
        )}
      <div className="flex shrink-0 items-center gap-1">
        <Checkbox
          id={`hide-saved-queue-${item.id}`}
          checked={Boolean(item.hidden)}
          onCheckedChange={(checked) =>
            onToggleHidden(item.id, checked === true)
          }
        />
        <Label
          htmlFor={`hide-saved-queue-${item.id}`}
          className="text-muted-foreground cursor-pointer text-[10px] font-normal select-none"
        >
          Hide
        </Label>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs"
        onClick={() => onRemove(item.id)}
        aria-label={`Remove ${item.title} from queue`}
      >
        Remove
      </Button>
    </div>
  );
}

interface SavedQueueProps {
  savedQueue: DownloadItem[];
  savedQueueAllHidden: boolean;
  showHidden: boolean;
  onShowHiddenChange: Dispatch<SetStateAction<boolean>>;
  onSavedQueueChange: Dispatch<SetStateAction<DownloadItem[]>>;
  collapsed: boolean;
  onCollapsedChange: Dispatch<SetStateAction<boolean>>;
  onDownloadQueue: () => void;
  canDownload: boolean;
}

export function DownloaderSavedQueue({
  savedQueue,
  savedQueueAllHidden,
  showHidden,
  onShowHiddenChange,
  onSavedQueueChange,
  collapsed,
  onCollapsedChange,
  onDownloadQueue,
  canDownload,
}: SavedQueueProps) {
  const setSavedQueue = onSavedQueueChange;
  const setShowHidden = onShowHiddenChange;
  const savedQueueCollapsed = collapsed;
  const setSavedQueueCollapsed = onCollapsedChange;

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    setSavedQueue((current) => {
      const oldIndex = current.findIndex((item) => item.id === active.id);
      const newIndex = current.findIndex((item) => item.id === over.id);
      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) {
        return current;
      }
      return arrayMove(current, oldIndex, newIndex);
    });
  };

  const handleToggleHidden = (id: string, hidden: boolean) => {
    setSavedQueue((current) =>
      current.map((saved) => (saved.id === id ? { ...saved, hidden } : saved)),
    );
  };

  const handleRemove = (id: string) => {
    setSavedQueue((prev) => prev.filter((saved) => saved.id !== id));
  };

  const visibleIds = savedQueue
    .filter((item) => !item.hidden || showHidden)
    .map((item) => item.id);

  return (
    <>
      {savedQueue.some((item) => item.hidden) && (
        <div className="flex items-center gap-2">
          <Switch
            id="show-hidden-saved-queue"
            checked={showHidden}
            onCheckedChange={setShowHidden}
          />
          <Label
            htmlFor="show-hidden-saved-queue"
            className="text-muted-foreground cursor-pointer text-xs font-normal"
          >
            Show hidden queue items (
            {savedQueue.filter((item) => item.hidden).length})
          </Label>
        </div>
      )}
      {savedQueue.length > 0 && (!savedQueueAllHidden || showHidden) && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div className="flex items-center gap-2">
              <CardTitle className="text-sm">Saved queue</CardTitle>
              <Badge variant="secondary">{savedQueue.length}</Badge>
            </div>
            <div className="flex items-center gap-3">
              <Button
                size="sm"
                onClick={onDownloadQueue}
                disabled={!canDownload}
              >
                <Download className="mr-1.5 h-4 w-4" /> Download Queue
              </Button>
              <div className="flex items-center gap-1.5">
                <Checkbox
                  id="hide-all-saved-queue"
                  checked={savedQueue.every((item) => item.hidden)}
                  onCheckedChange={(checked) => {
                    const hidden = checked === true;
                    setSavedQueue((current) =>
                      current.map((item) => ({ ...item, hidden })),
                    );
                  }}
                />
                <Label
                  htmlFor="hide-all-saved-queue"
                  className="text-muted-foreground cursor-pointer text-xs font-normal select-none"
                >
                  Hide all
                </Label>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label={
                  savedQueueCollapsed
                    ? "Show saved queue items"
                    : "Collapse saved queue items"
                }
                title={savedQueueCollapsed ? "Show items" : "Collapse items"}
                onClick={() =>
                  setSavedQueueCollapsed((collapsed) => !collapsed)
                }
              >
                {savedQueueCollapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </Button>
            </div>
          </CardHeader>
          {!savedQueueCollapsed && (
            <CardContent className="space-y-1.5">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={visibleIds}
                  strategy={verticalListSortingStrategy}
                >
                  {savedQueue.map((item, index) =>
                    item.hidden && !showHidden ? null : (
                      <SortableQueueItem
                        key={item.id}
                        item={item}
                        index={index}
                        onToggleHidden={handleToggleHidden}
                        onRemove={handleRemove}
                      />
                    ),
                  )}
                </SortableContext>
              </DndContext>
            </CardContent>
          )}
        </Card>
      )}
    </>
  );
}
