import type { ToolbarFormatOptionsProps } from "./ToolbarFormatOptions";
import { ToolbarFormatOptions } from "./ToolbarFormatOptions";
import { ToolbarModeSwitch } from "./ToolbarModeSwitch";
import { ToolbarQualitySelector } from "./ToolbarQualitySelector";

export function ComposerToolbar(props: ToolbarFormatOptionsProps) {
  return (
    <div className="flex flex-1 justify-between flex-wrap items-center gap-2 rounded-xl">
      <div className="flex flex-wrap items-center gap-2">
        <ToolbarModeSwitch {...props} />
        <ToolbarQualitySelector {...props} />
      </div>
      <ToolbarFormatOptions {...props} />
    </div>
  );
}
