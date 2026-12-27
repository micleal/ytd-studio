import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  Check,
  Code2,
  Film,
  Image,
  ListMusic,
  Music,
  Scissors,
  Subtitles,
} from "lucide-react-native";

export type DownloadMode = "video" | "audio";
export type VideoQuality =
  | "best"
  | "2160"
  | "1440"
  | "1080"
  | "720"
  | "480"
  | "360";
export type VideoFormat = "mp4" | "mkv" | "webm";
export type AudioFormat = "mp3" | "m4a" | "opus" | "flac" | "wav";
export type AudioQuality = "0" | "320K" | "192K" | "128K";
export type SubtitleSource = "write" | "generated";
export type SubtitleTrack = {
  language: string;
  label: string;
  source: SubtitleSource;
};

export type DownloadOptions = {
  mode: DownloadMode;
  videoQuality: VideoQuality;
  videoFormat: VideoFormat;
  audioFormat: AudioFormat;
  audioQuality: AudioQuality;
  outputDir: string;
  embedSubtitles: boolean;
  subtitleTracks?: SubtitleTrack[];
  embedThumbnail: boolean;
  embedMetadata: boolean;
  sponsorBlock: boolean;
  downloadPlaylist: boolean;
};

export const DEFAULT_DOWNLOAD_OPTIONS: DownloadOptions = {
  mode: "video",
  videoQuality: "best",
  videoFormat: "mp4",
  audioFormat: "mp3",
  audioQuality: "192K",
  outputDir: "",
  embedSubtitles: false,
  embedThumbnail: false,
  embedMetadata: true,
  sponsorBlock: false,
  downloadPlaylist: false,
};

const colors = {
  brand: "#fb3748",
  primary: "#c81d25",
  ink: "#0a0a0a",
  muted: "#a3a3a3",
  white: "#fafafa",
};

const VIDEO_QUALITY_ITEMS: ReadonlyArray<{
  value: VideoQuality;
  label: string;
}> = [
  { value: "best", label: "Best" },
  { value: "2160", label: "4K" },
  { value: "1440", label: "1440p" },
  { value: "1080", label: "1080p" },
  { value: "720", label: "720p" },
  { value: "480", label: "480p" },
  { value: "360", label: "360p" },
];

const VIDEO_FORMAT_ITEMS: ReadonlyArray<{ value: VideoFormat; label: string }> =
  [
    { value: "mp4", label: "MP4" },
    { value: "mkv", label: "MKV" },
    { value: "webm", label: "WebM" },
  ];

const AUDIO_FORMAT_ITEMS: ReadonlyArray<{ value: AudioFormat; label: string }> =
  [
    { value: "mp3", label: "MP3" },
    { value: "m4a", label: "M4A" },
    { value: "opus", label: "Opus" },
    { value: "flac", label: "FLAC" },
    { value: "wav", label: "WAV" },
  ];

const AUDIO_QUALITY_ITEMS: ReadonlyArray<{
  value: AudioQuality;
  label: string;
}> = [
  { value: "0", label: "Best" },
  { value: "320K", label: "320 kbps" },
  { value: "192K", label: "192 kbps" },
  { value: "128K", label: "128 kbps" },
];

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`rounded-xl border px-3.5 py-2 ${
        selected ? "border-primary bg-primary" : "border-border bg-surface"
      }`}
    >
      <Text
        className={`text-xs font-semibold ${selected ? "text-foreground" : "text-foreground"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function OptionToggle({
  label,
  selected,
  onPress,
  icon: Icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon: typeof Image;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`flex-row items-center rounded-xl border px-3 py-2.5 ${
        selected ? "border-brand bg-primary/20" : "border-border bg-surface"
      }`}
    >
      <Icon size={15} color={selected ? colors.brand : colors.muted} />
      <Text
        className={`ml-2 text-xs font-semibold ${selected ? "text-brand" : "text-foreground"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const SUBTITLE_GROUPS: ReadonlyArray<{
  source: SubtitleSource;
  label: string;
}> = [
  { source: "write", label: "Write subtitles" },
  { source: "generated", label: "Generated subtitles" },
];

export function subtitleTrackKey(
  track: Pick<SubtitleTrack, "language" | "source">,
): string {
  return `${track.source}:${track.language}`;
}

export function AddDownloadOptions({
  options,
  onChange,
  availableSubtitleTracks = [],
  subtitleTracksLoading = false,
  subtitleTracksError = "",
  onFetchSubtitleTracks,
  onToggleSubtitles,
}: {
  options: DownloadOptions;
  onChange: (next: DownloadOptions) => void;
  availableSubtitleTracks?: readonly SubtitleTrack[];
  subtitleTracksLoading?: boolean;
  subtitleTracksError?: string;
  onFetchSubtitleTracks?: () => void;
  onToggleSubtitles?: (enabled: boolean) => void;
}) {
  const [subtitleQuery, setSubtitleQuery] = useState("");
  const update = <K extends keyof DownloadOptions>(
    key: K,
    value: DownloadOptions[K],
  ) => {
    onChange({ ...options, [key]: value });
  };

  const selectedTrackKeys = useMemo(
    () => new Set((options.subtitleTracks ?? []).map(subtitleTrackKey)),
    [options.subtitleTracks],
  );

  const toggleSubtitleTrack = (track: SubtitleTrack) => {
    const key = subtitleTrackKey(track);
    const current = options.subtitleTracks ?? [];
    const next = selectedTrackKeys.has(key)
      ? current.filter((item) => subtitleTrackKey(item) !== key)
      : [...current, track];
    update("subtitleTracks", next);
  };

  const filteredSubtitleTracks = useMemo(() => {
    const query = subtitleQuery.trim().toLowerCase();
    if (!query) return availableSubtitleTracks;
    return availableSubtitleTracks.filter((track) =>
      `${track.label} ${track.language}`.toLowerCase().includes(query),
    );
  }, [availableSubtitleTracks, subtitleQuery]);

  return (
    <View className="mb-6 rounded-2xl bg-panel p-4">
      <Text className="mb-2.5 text-xs font-bold uppercase tracking-widest text-muted">
        Format
      </Text>
      <View className="mb-4 flex-row gap-2">
        {(
          [
            ["video", "Video", Film],
            ["audio", "Audio", Music],
          ] as const
        ).map(([mode, label, Icon]) => {
          const selected = options.mode === mode;
          return (
            <Pressable
              key={mode}
              onPress={() => update("mode", mode)}
              className={`flex-1 flex-row items-center justify-center rounded-xl border py-2.5 ${
                selected
                  ? "border-primary bg-primary"
                  : "border-border bg-surface"
              }`}
            >
              <Icon size={15} color={colors.white} />
              <Text className="ml-2 text-sm font-semibold text-foreground">
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {options.mode === "video" ? (
        <>
          <Text className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">
            Quality
          </Text>
          <View className="mb-4 flex-row flex-wrap gap-2">
            {VIDEO_QUALITY_ITEMS.map(({ value, label }) => (
              <Chip
                key={value}
                label={label}
                selected={options.videoQuality === value}
                onPress={() => update("videoQuality", value)}
              />
            ))}
          </View>

          <Text className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">
            Container
          </Text>
          <View className="mb-4 flex-row flex-wrap gap-2">
            {VIDEO_FORMAT_ITEMS.map(({ value, label }) => (
              <Chip
                key={value}
                label={label}
                selected={options.videoFormat === value}
                onPress={() => update("videoFormat", value)}
              />
            ))}
          </View>
        </>
      ) : (
        <>
          <Text className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">
            Container
          </Text>
          <View className="mb-4 flex-row flex-wrap gap-2">
            {AUDIO_FORMAT_ITEMS.map(({ value, label }) => (
              <Chip
                key={value}
                label={label}
                selected={options.audioFormat === value}
                onPress={() => update("audioFormat", value)}
              />
            ))}
          </View>

          <Text className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">
            Quality
          </Text>
          <View className="mb-4 flex-row flex-wrap gap-2">
            {AUDIO_QUALITY_ITEMS.map(({ value, label }) => (
              <Chip
                key={value}
                label={label}
                selected={options.audioQuality === value}
                onPress={() => update("audioQuality", value)}
              />
            ))}
          </View>
        </>
      )}

      <Text className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">
        Options
      </Text>
      <View className="flex-row flex-wrap gap-2">
        <OptionToggle
          label="Thumbnail"
          selected={options.embedThumbnail}
          icon={Image}
          onPress={() => update("embedThumbnail", !options.embedThumbnail)}
        />
        <OptionToggle
          label="Metadata"
          selected={options.embedMetadata}
          icon={Code2}
          onPress={() => update("embedMetadata", !options.embedMetadata)}
        />
        {options.mode === "video" ? (
          <OptionToggle
            label="Subtitles"
            selected={options.embedSubtitles}
            icon={Subtitles}
            onPress={() => {
              const next = !options.embedSubtitles;
              if (onToggleSubtitles) {
                onToggleSubtitles(next);
              } else {
                update("embedSubtitles", next);
              }
            }}
          />
        ) : null}
        <OptionToggle
          label="SponsorBlock"
          selected={options.sponsorBlock}
          icon={Scissors}
          onPress={() => update("sponsorBlock", !options.sponsorBlock)}
        />
        <OptionToggle
          label="Playlist"
          selected={options.downloadPlaylist}
          icon={ListMusic}
          onPress={() => update("downloadPlaylist", !options.downloadPlaylist)}
        />
      </View>

      {options.mode === "video" && options.embedSubtitles ? (
        <View className="mt-4 border-t border-[#2c3027] pt-4">
          <View className="mb-2 flex-row items-center justify-between">
            <Text className="text-xs font-bold uppercase tracking-widest text-muted">
              Subtitles
              {selectedTrackKeys.size > 0
                ? ` · ${selectedTrackKeys.size} selected`
                : ""}
            </Text>
            {selectedTrackKeys.size > 0 ? (
              <Pressable onPress={() => update("subtitleTracks", [])}>
                <Text className="text-lime text-xs font-semibold">Clear</Text>
              </Pressable>
            ) : null}
          </View>

          {subtitleTracksLoading ? (
            <View className="flex-row items-center py-2">
              <ActivityIndicator size="small" color={colors.brand} />
              <Text className="ml-2 text-xs text-muted">
                Fetching available subtitles…
              </Text>
            </View>
          ) : subtitleTracksError ? (
            <View className="rounded-xl bg-[#3b2923] p-3">
              <Text className="text-xs text-[#ffb59c]">
                {subtitleTracksError}
              </Text>
              {onFetchSubtitleTracks ? (
                <Pressable
                  onPress={onFetchSubtitleTracks}
                  className="mt-2 self-start"
                >
                  <Text className="text-lime text-xs font-bold">Retry</Text>
                </Pressable>
              ) : null}
            </View>
          ) : availableSubtitleTracks.length === 0 ? (
            <View className="flex-row items-center justify-between rounded-xl bg-[#242821] px-3 py-2.5">
              <Text className="flex-1 text-xs text-muted">
                No subtitle tracks loaded yet.
              </Text>
              {onFetchSubtitleTracks ? (
                <Pressable
                  onPress={onFetchSubtitleTracks}
                  className="bg-lime ml-3 rounded-lg px-3 py-1.5"
                >
                  <Text className="text-xs font-bold text-ink">Load</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <>
              <TextInput
                value={subtitleQuery}
                onChangeText={setSubtitleQuery}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="Search subtitle languages…"
                placeholderTextColor="#73766e"
                className="mb-3 rounded-xl border border-[#34372f] bg-[#242821] px-3 py-2 text-xs text-white"
              />
              {filteredSubtitleTracks.length === 0 ? (
                <Text className="text-xs text-muted">
                  No subtitle languages found.
                </Text>
              ) : (
                SUBTITLE_GROUPS.map((group) => {
                  const groupTracks = filteredSubtitleTracks.filter(
                    (track) => track.source === group.source,
                  );
                  if (groupTracks.length === 0) return null;
                  return (
                    <View key={group.source} className="mb-3">
                      <Text className="mb-1.5 text-[11px] font-semibold text-muted">
                        {group.label}
                      </Text>
                      <View className="flex-row flex-wrap gap-2">
                        {groupTracks.map((track) => {
                          const selected = selectedTrackKeys.has(
                            subtitleTrackKey(track),
                          );
                          return (
                            <Pressable
                              key={subtitleTrackKey(track)}
                              onPress={() => toggleSubtitleTrack(track)}
                              className={`flex-row items-center rounded-xl border px-3 py-1.5 ${
                                selected
                                  ? "border-lime bg-lime"
                                  : "border-[#34372f] bg-[#242821]"
                              }`}
                            >
                              {selected ? (
                                <Check size={12} color={colors.ink} />
                              ) : null}
                              <Text
                                className={`text-xs font-semibold ${
                                  selected ? "ml-1 text-ink" : "text-white"
                                }`}
                              >
                                {track.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })
              )}
            </>
          )}
        </View>
      ) : null}

      <Text className="mt-4 text-xs text-muted">
        Saved to Studio&apos;s domain folder rule or default download folder
      </Text>
    </View>
  );
}
