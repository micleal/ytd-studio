import type { SubtitleSource, SubtitleTrack } from "@ytd/shared";
import { ComboboxMultiSelect, type ComboboxOptionGroup } from "@ytd/ui/components/combobox";

interface SubtitleLanguageComboboxProps {
  tracks: SubtitleTrack[];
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
  const groups: ComboboxOptionGroup[] = GROUPS.map((group) => ({
    label: group.label,
    options: tracks
      .filter((track) => track.source === group.source)
      .map((track) => ({
        value: subtitleTrackKey(track),
        label: track.label,
      })),
  }));

  return (
    <ComboboxMultiSelect
      groups={groups}
      value={selectedTracks}
      onValueChange={onSelectedTracksChange}
      placeholder="Add subtitle languages..."
      emptyText="No subtitle languages found."
      ariaLabel="Subtitle languages"
      disabled={disabled}
    />
  );
}
