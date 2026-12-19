import { Button, cn } from "@ytd/ui";
import { Textarea } from "@ytd/ui/components/textarea";
import type { Dispatch, SetStateAction } from "react";
import React, { useCallback, useRef } from "react";
import type { DownloaderComposerProps } from "./DownloaderComposer";
import { ClipboardPaste, History } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@ytd/ui/components/tooltip";

export function ComposerEditor({
  ref,
  url,
  onUrlChange,
  onAnalyze,
  onPaste,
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
      <div className="">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button variant="outline" size="icon-sm" onClick={() => setHistoryOpen(!historyOpen)}>
                <History />
              </Button>
            }
          />
          <TooltipContent>Fetched Metadata history</TooltipContent>
        </Tooltip>
      </div>
      <div className="flex-1 flex">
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
            "block w-full resize-none bg-transparent! px-0 ring-0! border-none text-foreground outline-none placeholder:text-muted-foreground/80 disabled:cursor-not-allowed disabled:opacity-50 min-h-7 text-[13px]/relaxed sm:text-sm/relaxed max-h-80",
          )}
        />
      </div>
      <div>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="outline"
                size="icon-sm"
                onClick={onPaste}
                aria-label="Paste URL from clipboard"
              >
                <ClipboardPaste />
              </Button>
            }
          />
          <TooltipContent side="top">Paste from clipboard</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
