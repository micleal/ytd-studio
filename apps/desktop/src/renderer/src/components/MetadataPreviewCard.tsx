import { formatDuration, formatViews } from "@/lib/utils";
import { VideoMetadata } from "@ytd/shared";
import {
  Badge,
  Button,
  ButtonGroupSeparator,
  buttonGroupVariants,
  buttonVariants,
  cn,
  DropdownMenu,
  DropdownMenuTrigger,
} from "@ytd/ui";
import { ChevronDown, ChevronDownIcon, ListVideoIcon } from "lucide-react";
import { ButtonGroup } from "@ytd/ui";

export function MetadataPreviewCard({
  metadata,
  onSave,
  alreadySaved = false,
}: React.ComponentProps<"div"> & {
  metadata: VideoMetadata;
  onSave: () => void;
  alreadySaved?: boolean;
}) {
  return (
    <div className="flex flex-col sm:flex-row gap-4 rounded-xl border bg-muted/30 p-3.5">
      {metadata.thumbnail && (
        <img
          src={metadata.thumbnail}
          alt={metadata.title}
          className="h-28 w-full sm:w-48 rounded-lg object-cover shrink-0 bg-muted"
        />
      )}
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-semibold text-sm justify-between leading-snug line-clamp-2">
            {metadata.title}
          </h2>
          <Badge variant="outline" className="shrink-0">
            {metadata.extractor}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">{metadata.uploader}</p>
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
          {metadata.duration !== null && (
            <Badge variant="secondary">
              {formatDuration(metadata.duration)}
            </Badge>
          )}
          {metadata.viewCount !== null && (
            <span>{formatViews(metadata.viewCount)}</span>
          )}
          {metadata.isPlaylist && (
            <Badge variant="warning">
              <ListVideoIcon className="h-3 w-3 mr-1" />
              Playlist{" "}
              {metadata.playlistCount
                ? `(${metadata.playlistCount} items)`
                : ""}
            </Badge>
          )}
        </div>
        <ButtonGroup>
          <Button onClick={onSave} disabled={alreadySaved}>
            {alreadySaved ? "In Download Queue" : "Add to Queue"}
          </Button>
          <ButtonGroupSeparator />
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn(buttonVariants({ variant: "default", size: "icon" }))}
            >
              <ChevronDownIcon />
            </DropdownMenuTrigger>
          </DropdownMenu>
        </ButtonGroup>
      </div>
    </div>
  );
}
