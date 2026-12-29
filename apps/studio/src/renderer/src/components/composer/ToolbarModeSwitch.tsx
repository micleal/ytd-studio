import { Film, Music } from "lucide-react";

import type { DownloadMode } from "@ytd/shared";
import { Tabs, TabsList, TabsTrigger } from "@ytd/ui";

import type { ToolbarFormatOptionsProps } from "./ToolbarFormatOptions";

export function ToolbarModeSwitch({
  mode,
  onModeChange,
}: ToolbarFormatOptionsProps) {
  return (
    <div className="shrink-0">
      <Tabs
        value={mode}
        onValueChange={(value) => onModeChange(value as DownloadMode)}
      >
        <TabsList className="h-8">
          <TabsTrigger value="video">
            <Film className="mr-1.5 h-3.5 w-3.5" />
            Video
          </TabsTrigger>
          <TabsTrigger value="audio">
            <Music className="mr-1.5 h-3.5 w-3.5" />
            Audio
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
