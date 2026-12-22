import { useMemo, useState } from "react";
import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { Check, X } from "lucide-react";
import type { SubtitleSource, SubtitleTrack } from "@ytd/shared";
import { cn } from "@ytd/ui/lib/utils";

interface SubtitleLanguageComboboxProps {
  tracks: readonly SubtitleTrack[];
  selectedTracks: string[];
  onSelectedTracksChange: (tracks: string[]) => void;
  disabled?: boolean;
}

const GROUPS: ReadonlyArray<{ source: SubtitleSource; label: string }> = [
  { source: "write", label: "Write subtitles" },
  { source: "generated", label: "Generated subtitles" },
];

export function subtitleTrackKey(track: Pick<SubtitleTrack, "language" | "source">): string {
  return `${track.source}:${track.language}`;
}

export function MetadataSubtitleLanguageCombobox({
  tracks,
  selectedTracks,
  onSelectedTracksChange,
  disabled = false,
}: SubtitleLanguageComboboxProps) {
  const [query, setQuery] = useState("");
  const options = useMemo(() => {
    return tracks.map((track) => ({ ...track, value: subtitleTrackKey(track) }));
  }, [tracks]);
  const selectedValues = options.filter((track) => selectedTracks.includes(track.value));

  return (
    <ComboboxPrimitive.Root
      items={options}
      multiple
      value={selectedValues}
      onValueChange={(values) => onSelectedTracksChange(values.map((track) => track.value))}
      inputValue={query}
      onInputValueChange={setQuery}
      itemToStringLabel={(track) => track.label}
      itemToStringValue={(track) => track.language}
      disabled={disabled || tracks.length === 0}
    >
      <ComboboxPrimitive.Chips
        aria-label="Subtitle languages"
        className="flex max-h-24 min-h-9 w-full flex-wrap items-center gap-1.5 overflow-y-auto rounded-md border border-input bg-background px-2 py-1 text-sm shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30"
      >
        <ComboboxPrimitive.Value>
          {(values: readonly (typeof options)[number][]) =>
            values.map((track) => (
              <ComboboxPrimitive.Chip
                key={track.value}
                aria-label={track.label}
                className="flex h-6 max-w-full items-center gap-1 rounded-sm bg-muted px-1.5 text-xs font-medium text-foreground"
              >
                <span className="truncate">{track.label}</span>
                <ComboboxPrimitive.ChipRemove
                  aria-label={`Remove ${track.label}`}
                  className="flex size-5 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-background hover:text-foreground"
                >
                  <X className="size-3" />
                </ComboboxPrimitive.ChipRemove>
              </ComboboxPrimitive.Chip>
            ))
          }
        </ComboboxPrimitive.Value>
        <ComboboxPrimitive.Input
          aria-label="Subtitle languages"
          placeholder="Add subtitle languages..."
          className="h-6 min-w-36 flex-1 bg-transparent px-1 text-xs outline-none placeholder:text-muted-foreground"
        />
      </ComboboxPrimitive.Chips>
      <ComboboxPrimitive.Portal>
        <ComboboxPrimitive.Positioner sideOffset={5} align="start" className="z-50 outline-none">
          <ComboboxPrimitive.Popup className="w-(--anchor-width) min-w-64 overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md">
            <ComboboxPrimitive.Empty className="px-3 py-6 text-center text-xs text-muted-foreground">
              No subtitle languages found.
            </ComboboxPrimitive.Empty>
            <ComboboxPrimitive.List className="max-h-80 overflow-y-auto p-1">
              {GROUPS.map((group) => (
                <ComboboxPrimitive.Group
                  key={group.source}
                  items={options.filter((track) => track.source === group.source)}
                >
                  <ComboboxPrimitive.GroupLabel className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.label}
                  </ComboboxPrimitive.GroupLabel>
                  <ComboboxPrimitive.Collection>
                    {(track: (typeof options)[number]) => {
                      return (
                        <ComboboxPrimitive.Item
                          key={track.value}
                          value={track}
                          className={cn(
                            "relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-xs outline-none select-none",
                            "data-highlighted:bg-accent data-highlighted:text-accent-foreground",
                          )}
                        >
                          <span className="min-w-0 flex-1 truncate">{track.label}</span>
                          <ComboboxPrimitive.ItemIndicator className="absolute right-2 flex size-4 items-center justify-center">
                            <Check className="size-3.5" />
                          </ComboboxPrimitive.ItemIndicator>
                        </ComboboxPrimitive.Item>
                      );
                    }}
                  </ComboboxPrimitive.Collection>
                </ComboboxPrimitive.Group>
              ))}
            </ComboboxPrimitive.List>
          </ComboboxPrimitive.Popup>
        </ComboboxPrimitive.Positioner>
      </ComboboxPrimitive.Portal>
    </ComboboxPrimitive.Root>
  );
}
