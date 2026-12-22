import type { Dispatch, SetStateAction } from "react";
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
import { ChevronDown, ChevronRight, Download } from "lucide-react";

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
            className="cursor-pointer text-xs font-normal text-muted-foreground"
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
                  className="cursor-pointer select-none text-xs font-normal text-muted-foreground"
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
              {savedQueue.map((item, index) =>
                item.hidden && !showHidden ? null : (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-md border bg-muted/20 px-2 py-1"
                  >
                    <span className="w-5 shrink-0 text-center text-[11px] text-muted-foreground">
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
                      <div className="truncate text-xs font-medium">
                        {item.title}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {item.uploader}
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className="px-1.5 py-0 text-[10px]"
                    >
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
                          setSavedQueue((current) =>
                            current.map((saved) =>
                              saved.id === item.id
                                ? { ...saved, hidden: checked === true }
                                : saved,
                            ),
                          )
                        }
                      />
                      <Label
                        htmlFor={`hide-saved-queue-${item.id}`}
                        className="cursor-pointer select-none text-[10px] font-normal text-muted-foreground"
                      >
                        Hide
                      </Label>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() =>
                        setSavedQueue((prev) =>
                          prev.filter((saved) => saved.id !== item.id),
                        )
                      }
                      aria-label={`Remove ${item.title} from queue`}
                    >
                      Remove
                    </Button>
                  </div>
                ),
              )}
            </CardContent>
          )}
        </Card>
      )}
    </>
  );
}
