import { Button, cn } from "@ytd/ui";
import { Textarea } from "@ytd/ui/components/textarea";
import React, { Dispatch, SetStateAction, useCallback, useRef } from "react";
import { DownloaderComposerProps } from "./DownloaderComposer";
import { ClipboardPaste, History } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@ytd/ui/components/tooltip";

export function ComposerEditor({
  ref,
  url,
  onUrlChange,
  onAnalyze,
  onPaste,
  analyzing,
  canAnalyze,
  metadataHistory,
  onSelectHistoryItem,
  onDeleteHistoryItem,
  historyOpen,
  setHistoryOpen,
}: DownloaderComposerProps & {
  readonly ref?: React.Ref<HTMLTextAreaElement>;
  readonly historyOpen: boolean;
  readonly setHistoryOpen: Dispatch<SetStateAction<boolean>>;
}) {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const setRefs = useCallback(
    (node: HTMLTextAreaElement | null) => {
      internalRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref && "current" in ref) {
        (ref as React.RefObject<HTMLTextAreaElement | null>).current = node;
      }
    },
    [ref],
  );

  return (
    <div className="relative flex gap-2">
      <Tooltip>
        <TooltipTrigger>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => setHistoryOpen(!historyOpen)}
          >
            <History />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Fetched Metadata history</TooltipContent>
      </Tooltip>
      <Textarea
        ref={setRefs}
        rows={1}
        value={url}
        placeholder="Paste a YouTube, Twitch, Vimeo, or any yt-dlp supported URL..."
        onChange={(e) => onUrlChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onAnalyze();
        }}
        className={cn(
          "block w-full resize-none bg-transparent! px-0 ring-0! border-none text-foreground outline-none placeholder:text-muted-foreground/80 disabled:cursor-not-allowed disabled:opacity-50 min-h-7 text-[13px]/relaxed sm:text-sm/relaxed",
        )}
      />
      <Tooltip>
        <TooltipTrigger>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onPaste}
            aria-label="Paste URL from clipboard"
          >
            <ClipboardPaste />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">Paste from clipboard</TooltipContent>
      </Tooltip>
    </div>
  );
}
