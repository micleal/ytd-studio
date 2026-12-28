import type { Dispatch, SetStateAction } from "react";

import { Trash2 } from "lucide-react";

import type { VideoMetadata } from "@ytd/shared";
import { Button } from "@ytd/ui";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@ytd/ui/components/item";
import { ScrollArea } from "@ytd/ui/components/scroll-area";

interface ComposerHistoryContainerProps {
  metadataHistory: VideoMetadata[];
  onSelectHistoryItem: (metadata: VideoMetadata) => void;
  onDeleteHistoryItem: (wepageUrl: string) => void;
}

export function ComposerHistoryContainer({
  metadataHistory,
  onSelectHistoryItem,
  onDeleteHistoryItem,
  setHistoryOpen,
}: ComposerHistoryContainerProps & {
  readonly setHistoryOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <div className="bg-popover text-popover-foreground absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-lg border shadow-lg">
      <ScrollArea className="max-h-80">
        <div className="p-2">
          <div className="mb-1 flex items-center justify-between px-1.5 py-1">
            <span className="text-xs font-medium">Recently analyzed</span>
            <span className="text-muted-foreground text-[10px]">
              {metadataHistory.length}
            </span>
          </div>
          {metadataHistory.length === 0 ? (
            <p className="text-muted-foreground px-2 py-5 text-center text-xs">
              Successfully analyzed videos will appear here.
            </p>
          ) : (
            <ItemGroup className="gap-1">
              {metadataHistory.map((entry) => (
                <Item
                  key={entry.webpageUrl}
                  variant="muted"
                  size="sm"
                  role="button"
                  tabIndex={0}
                  aria-label={`Use analyzed video ${entry.title}`}
                  onClick={() => {
                    onSelectHistoryItem(entry);
                    setHistoryOpen(false);
                  }}
                  onKeyDown={(event) => {
                    if (
                      event.target === event.currentTarget &&
                      (event.key === "Enter" || event.key === " ")
                    ) {
                      event.preventDefault();
                      onSelectHistoryItem(entry);
                      setHistoryOpen(false);
                    }
                  }}
                  className="cursor-pointer"
                >
                  {entry.thumbnail && (
                    <ItemMedia variant="image" className="h-9 w-14">
                      <img src={entry.thumbnail} alt="" />
                    </ItemMedia>
                  )}
                  <ItemContent>
                    <ItemTitle className="w-full truncate text-xs">
                      {entry.title}
                    </ItemTitle>
                    <span className="text-muted-foreground truncate text-[10px]">
                      {entry.uploader} · {entry.webpageUrl}
                    </span>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Delete ${entry.title} from analyzed history`}
                      title="Delete from history"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteHistoryItem(entry.webpageUrl);
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
