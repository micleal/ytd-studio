import React, { useMemo } from "react";

import type { SubtitleSource, SubtitleTrack } from "@ytd/shared";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@ytd/ui";
import { Item, ItemDescription, ItemTitle } from "@ytd/ui/components/item";

interface SubtitleLanguageComboboxProps {
  tracks: readonly SubtitleTrack[];
  selectedTracks: string[];
  onSelectedTracksChange: (tracks: string[]) => void;
  disabled?: boolean;
}

interface SubtitleItem extends SubtitleTrack {
  value: string;
}

interface SubtitleGroup {
  value: string;
  source: SubtitleSource;
  items: SubtitleItem[];
}

const GROUPS: ReadonlyArray<{ source: SubtitleSource; label: string }> = [
  { source: "write", label: "Write" },
  { source: "generated", label: "Generated" },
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
  const anchor = useComboboxAnchor();

  const { items, byKey } = useMemo(() => {
    const map = new Map<string, SubtitleItem>();
    const bySource = new Map<SubtitleSource, SubtitleItem[]>();

    for (const track of tracks) {
      const item: SubtitleItem = { ...track, value: subtitleTrackKey(track) };
      map.set(item.value, item);
      const list = bySource.get(track.source);
      if (list) {
        list.push(item);
      } else {
        bySource.set(track.source, [item]);
      }
    }

    const groups: SubtitleGroup[] = GROUPS.map((group) => ({
      value: group.label,
      source: group.source,
      items: bySource.get(group.source) ?? [],
    })).filter((group) => group.items.length > 0);

    return { items: groups, byKey: map };
  }, [tracks]);

  const value = useMemo(
    () =>
      selectedTracks
        .map((key) => byKey.get(key))
        .filter((item): item is SubtitleItem => item !== undefined),
    [selectedTracks, byKey],
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2 sm:flex">
      <Combobox
        multiple
        autoHighlight

        disabled={disabled}
        items={items}
        itemToStringLabel={(sub: SubtitleItem) => sub.label}
        value={value}
        onValueChange={(next: SubtitleItem[]) =>
          onSelectedTracksChange(next.map((item) => item.value))
        }
      >
        <ComboboxChips ref={anchor} className="w-full max-w-xs">
          <ComboboxValue>
            {(values: SubtitleItem[]) => (
              <React.Fragment>
                {values.map((item) => (
                  <ComboboxChip
                    key={item.value}
                    className="bg-background border"
                  >
                    {item.label}
                  </ComboboxChip>
                ))}
                <ComboboxChipsInput placeholder="Subtitles" />
              </React.Fragment>
            )}
          </ComboboxValue>
        </ComboboxChips>
        <ComboboxContent anchor={anchor} className="">
          <ComboboxEmpty>No subtitle found</ComboboxEmpty>
          <ComboboxList>
            {(group: SubtitleGroup) => (
              <ComboboxGroup key={group.source} items={group.items}>
                <ComboboxLabel>{group.value}</ComboboxLabel>
                <ComboboxCollection>
                  {(sub: SubtitleItem) => (
                    <ComboboxItem key={sub.value} value={sub}>
                      <Item size="xs" className="p-0">
                        <ItemTitle className="whitespace-nowrap">
                          {sub.label}
                        </ItemTitle>
                        <ItemDescription>{sub.language}</ItemDescription>
                      </Item>
                    </ComboboxItem>
                  )}
                </ComboboxCollection>
              </ComboboxGroup>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
