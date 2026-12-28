import { useMemo, useState } from "react";

import { Check, ChevronsUpDown, X } from "lucide-react";

import type { SubtitleSource, SubtitleTrack } from "@ytd/shared";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@ytd/ui/components/command";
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

export function subtitleTrackKey(
  track: Pick<SubtitleTrack, "language" | "source">,
): string {
  return `${track.source}:${track.language}`;
}

export function MetadataSubtitleLanguageCombobox({
  tracks,
  selectedTracks,
  onSelectedTracksChange,
  disabled = false,
}: SubtitleLanguageComboboxProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const options = useMemo(
    () => tracks.map((track) => ({ ...track, value: subtitleTrackKey(track) })),
    [tracks],
  );
  const selected = options.filter((track) =>
    selectedTracks.includes(track.value),
  );

  const toggle = (value: string) => {
    onSelectedTracksChange(
      selectedTracks.includes(value)
        ? selectedTracks.filter((selectedValue) => selectedValue !== value)
        : [...selectedTracks, value],
    );
  };

  return (
    <div className="space-y-2">
      {selected.length > 0 && (
        <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
          {selected.map((track) => (
            <span
              key={track.value}
              className="bg-muted text-foreground inline-flex h-6 max-w-full items-center gap-1 rounded-sm px-1.5 text-xs font-medium"
            >
              <span className="truncate">{track.label}</span>
              <button
                type="button"
                aria-label={`Remove ${track.label}`}
                disabled={disabled}
                onClick={() => toggle(track.value)}
                className="text-muted-foreground hover:bg-background hover:text-foreground focus-visible:ring-ring -mr-1 flex size-5 shrink-0 items-center justify-center rounded-sm outline-none focus-visible:ring-2 disabled:opacity-50"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="relative">
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label="Subtitle languages"
          disabled={disabled || tracks.length === 0}
          onClick={() => {
            setOpen((wasOpen) => !wasOpen);
            setQuery("");
          }}
          className="border-input ring-offset-background focus:ring-ring flex h-9 w-full items-center justify-between rounded-md border bg-transparent px-3 text-sm whitespace-nowrap shadow-xs focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="text-muted-foreground truncate">
            {selected.length
              ? `${selected.length} subtitle language${selected.length === 1 ? "" : "s"} selected`
              : "Select subtitle languages..."}
          </span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </button>

        {open && (
          <div className="bg-popover text-popover-foreground absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-md border shadow-md">
            <Command shouldFilter={false} className="rounded-md">
              <CommandInput
                value={query}
                onValueChange={setQuery}
                placeholder="Search subtitle languages..."
              />
              <CommandList>
                {options.filter((track) => {
                  const text = `${track.label} ${track.language}`.toLowerCase();
                  return text.includes(query.trim().toLowerCase());
                }).length === 0 && (
                  <CommandEmpty>No subtitle languages found.</CommandEmpty>
                )}
                {GROUPS.map((group, index) => {
                  const groupTracks = options.filter(
                    (track) =>
                      track.source === group.source &&
                      `${track.label} ${track.language}`
                        .toLowerCase()
                        .includes(query.trim().toLowerCase()),
                  );
                  if (groupTracks.length === 0) return null;
                  return (
                    <div key={group.source}>
                      {index > 0 && <CommandSeparator />}
                      <CommandGroup heading={group.label}>
                        {groupTracks.map((track) => {
                          const isSelected = selectedTracks.includes(
                            track.value,
                          );
                          return (
                            <CommandItem
                              key={track.value}
                              value={track.value}
                              onSelect={() => toggle(track.value)}
                              className="text-xs"
                            >
                              <span className="min-w-0 flex-1 truncate">
                                {track.label}
                              </span>
                              <Check
                                className={cn(
                                  "ml-auto size-3.5",
                                  !isSelected && "opacity-0",
                                )}
                              />
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </div>
                  );
                })}
              </CommandList>
            </Command>
          </div>
        )}
      </div>
    </div>
  );
}
