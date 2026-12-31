import type {
  DownloadMode,
  MediaPayload,
  PlayerMediaPayload,
  PlayerMediaPlaylist,
  PlayerMediaState,
  PlayerSubtitleTrack,
  PlayerTitleBarStyle,
  SubtitleColor,
  ThemeMode,
} from "./schemas";

export const MEDIA_PROTOCOL = "ytd-media";

export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

export type PlaylistLoopMode = "none" | "all" | "one";

export type TaskbarProgressMode =
  | "none"
  | "normal"
  | "indeterminate"
  | "error"
  | "paused";

export type TaskbarMediaControlAction = "previous" | "toggle-play" | "next";

export interface TaskbarPlaybackState {
  hasMedia: boolean;
  isPlaying: boolean;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface WindowState {
  isMaximized: boolean;
  isFullScreen: boolean;
  platform: string;
}

export interface PlayerPreferences {
  theme: ThemeMode;
  playerTitleBarStyle?: PlayerTitleBarStyle;
  subtitleFontSize: number;
  subtitleBackgroundEnabled: boolean;
  subtitleColor: SubtitleColor;
  volume: number;
}

export interface PlayerWindowApi {
  getWindowState: () => Promise<WindowState>;
  minimizeWindow: () => Promise<void>;
  toggleMaximizeWindow: () => Promise<void>;
  closeWindow: () => Promise<void>;
  setTitleBarOverlay?: (options: {
    color?: string;
    symbolColor?: string;
  }) => Promise<void>;
  setTaskbarProgress?: (
    progress: number,
    mode?: TaskbarProgressMode,
  ) => Promise<void>;
  setTaskbarPlaybackState?: (state: TaskbarPlaybackState) => Promise<void>;
  onTaskbarMediaControl?: (
    callback: (action: TaskbarMediaControlAction) => void,
  ) => () => void;
  onWindowStateChange: (
    callback: (state: {
      isMaximized: boolean;
      isFullScreen: boolean;
      isMoving?: boolean;
    }) => void,
  ) => () => void;
  getPlayerMedia: () => Promise<PlayerMediaState | null>;
  onPlayerMediaChanged: (
    callback: (media: PlayerMediaState) => void,
  ) => () => void;
  runPlayer: (media: string | PlayerMediaPayload) => Promise<void>;
  switchPlayerMedia: (media: string | PlayerMediaPayload) => Promise<void>;
  pickPlayerMedia: () => Promise<string | null>;
  getPlayerSubtitles: (filePath: string) => Promise<PlayerSubtitleTrack[]>;
  getPlayerSubtitleContent: (trackId: string) => Promise<string | null>;
  getPlayerLyrics?: (filePath: string) => Promise<string | null>;
  pickPlayerSubtitle: () => Promise<PlayerSubtitleTrack | null>;
  pickPlayerPlaylistMedia: () => Promise<MediaPayload[]>;
  getPlayerMediaPlaylist: (
    filePath: string,
  ) => Promise<PlayerMediaPlaylist | null>;
  getPlayerPlaylists: () => Promise<PlayerMediaPlaylist[]>;
  savePlayerMediaPlaylist: (
    playlist: PlayerMediaPlaylist,
  ) => Promise<PlayerMediaPlaylist>;
  deletePlayerMediaPlaylist: (id: string) => Promise<void>;
  onPlayerPlaylistsUpdated: (
    callback: (playlists: PlayerMediaPlaylist[]) => void,
  ) => () => void;
  getSettings: () => Promise<PlayerPreferences>;
  updateSettings: (
    partial: Partial<PlayerPreferences>,
  ) => Promise<PlayerPreferences>;
  onSettingsChanged: (
    callback: (settings: PlayerPreferences) => void,
  ) => () => void;
  showInFolder: (filePath: string) => Promise<void>;
  openPath: (targetPath: string) => Promise<void>;
  openStudio: () => Promise<void>;
}

export const AUDIO_EXTENSIONS = new Set([
  ".mp3",
  ".m4a",
  ".aac",
  ".opus",
  ".ogg",
  ".flac",
  ".wav",
]);

export const TRANSCODE_VIDEO_EXTENSIONS = new Set([".avi"]);

export function requiresTranscoding(filePath: string): boolean {
  const dotIndex = filePath.lastIndexOf(".");
  const ext = dotIndex >= 0 ? filePath.slice(dotIndex).toLowerCase() : "";
  return TRANSCODE_VIDEO_EXTENSIONS.has(ext);
}

export const MEDIA_MIME_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".m4v": "video/x-m4v",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".mov": "video/quicktime",
  ".avi": "video/x-msvideo",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".opus": "audio/opus",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".wav": "audio/wav",
};

export const PLAYER_FILE_EXTENSIONS = new Set(Object.keys(MEDIA_MIME_TYPES));

export const PLAYER_MEDIA_DIALOG_EXTENSIONS = [
  "3g2",
  "3gp",
  "aac",
  "ac3",
  "aif",
  "aiff",
  "alac",
  "amr",
  "ape",
  "asf",
  "avi",
  "dts",
  "flac",
  "flv",
  "m2ts",
  "m4a",
  "m4v",
  "mka",
  "mkv",
  "mov",
  "mp3",
  "mp4",
  "mpeg",
  "mpg",
  "oga",
  "ogg",
  "ogv",
  "opus",
  "wav",
  "webm",
  "wma",
  "wmv",
];

export const SUBTITLE_EXTENSIONS = new Set([".vtt", ".srt", ".ass", ".ssa"]);
export const SUBTITLE_DIALOG_EXTENSIONS = ["vtt", "srt", "ass", "ssa"];

export function normalizeMediaPathForCompare(filePath: string): string {
  return filePath.replace(/\\/g, "/").toLowerCase();
}

export function formatPlayerTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const paddedSecs = String(secs).padStart(2, "0");

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${paddedSecs}`;
  }
  return `${minutes}:${paddedSecs}`;
}

export function resolveMediaMode(
  filePath: string,
  requestedMode?: DownloadMode,
): DownloadMode {
  if (requestedMode) {
    return requestedMode;
  }
  const dotIndex = filePath.lastIndexOf(".");
  const ext = dotIndex >= 0 ? filePath.slice(dotIndex).toLowerCase() : "";
  return AUDIO_EXTENSIONS.has(ext) ? "audio" : "video";
}

const TEXT_SUBTITLE_CODECS = new Set([
  "mov_text",
  "tx3g",
  "subrip",
  "srt",
  "ass",
  "ssa",
  "webvtt",
  "vtt",
  "text",
  "eia_608",
  "cc_dec",
  "microdvd",
  "jacosub",
  "mpl2",
  "pjs",
  "realtext",
  "sami",
  "stl",
  "subviewer",
  "subviewer1",
  "vplayer",
]);

const PGS_SUBTITLE_CODECS = new Set(["hdmv_pgs_subtitle", "pgs"]);

const ISO_639_2_TO_1: Record<string, string> = {
  ara: "ar",
  chi: "zh",
  zho: "zh",
  ces: "cs",
  cze: "cs",
  dan: "da",
  deu: "de",
  ger: "de",
  dut: "nl",
  nld: "nl",
  ell: "el",
  gre: "el",
  eng: "en",
  fin: "fi",
  fra: "fr",
  fre: "fr",
  heb: "he",
  hin: "hi",
  hun: "hu",
  ind: "id",
  ita: "it",
  jpn: "ja",
  kor: "ko",
  msa: "ms",
  may: "ms",
  nob: "nb",
  nor: "no",
  pol: "pl",
  por: "pt",
  ron: "ro",
  rum: "ro",
  rus: "ru",
  spa: "es",
  swe: "sv",
  tha: "th",
  tur: "tr",
  ukr: "uk",
  vie: "vi",
};

const languageNames = (() => {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" });
  } catch {
    return null;
  }
})();

export function formatLanguageLabel(rawTag: string): string {
  const cleaned = rawTag.trim();
  if (!cleaned || cleaned.toLowerCase() === "und") {
    return "Unknown";
  }

  const normalized = ISO_639_2_TO_1[cleaned.toLowerCase()] ?? cleaned;
  if (languageNames) {
    try {
      const display = languageNames.of(normalized);
      if (display && display.toLowerCase() !== normalized.toLowerCase()) {
        return display;
      }
    } catch {
      // Fall back to raw tag when BCP-47 parsing rejects custom tags like "orig"
    }
  }
  return cleaned;
}

export interface ProbedSubtitleStream {
  streamIndex: number;
  language: string;
  codec: string;
  title?: string;
  format: "text" | "pgs";
}

export function parseFfmpegSubtitleStreams(
  stderr: string,
): ProbedSubtitleStream[] {
  const lines = stderr.split(/\r?\n/);
  const streams: ProbedSubtitleStream[] = [];
  let current: ProbedSubtitleStream | null = null;
  let inMetadata = false;

  for (const line of lines) {
    const streamMatch = line.match(
      /^\s*Stream\s+#0:(\d+)(?:\[[^\]]+\])?(?:\(([^)]+)\))?:\s*Subtitle:\s*([^\s(,]+)/i,
    );
    if (streamMatch) {
      if (current) {
        streams.push(current);
      }
      current = {
        streamIndex: Number(streamMatch[1]),
        language: streamMatch[2]?.trim() || "und",
        codec: streamMatch[3]!.trim().toLowerCase(),
        format: "text",
      };
      inMetadata = false;
      continue;
    }

    if (/^\s*Stream\s+#/i.test(line) || /^\S/.test(line)) {
      if (current) {
        streams.push(current);
        current = null;
      }
      inMetadata = false;
      continue;
    }

    if (!current) continue;

    if (/^\s*Metadata:\s*$/i.test(line)) {
      inMetadata = true;
      continue;
    }

    if (inMetadata) {
      const metaMatch = line.match(/^\s+([a-zA-Z0-9_-]+)\s*:\s*(.+)$/);
      if (metaMatch) {
        const key = metaMatch[1]!.toLowerCase();
        const value = metaMatch[2]!.trim();
        if (key === "title" && value) {
          current.title = value;
        } else if (key === "language" && value && current.language === "und") {
          current.language = value;
        }
      } else if (!/^\s{4,}/.test(line)) {
        inMetadata = false;
      }
    }
  }

  if (current) {
    streams.push(current);
  }

  return streams
    .filter(
      (s) =>
        TEXT_SUBTITLE_CODECS.has(s.codec) || PGS_SUBTITLE_CODECS.has(s.codec),
    )
    .map((s) => ({
      ...s,
      format: PGS_SUBTITLE_CODECS.has(s.codec)
        ? ("pgs" as const)
        : ("text" as const),
    }));
}

export function convertSrtToVtt(srtContent: string): string {
  const normalized = srtContent
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");

  const converted = normalized.replace(
    /^(\d{1,2}:)?(\d{2}:\d{2}),(\d{3})(\s*-->\s*)(\d{1,2}:)?(\d{2}:\d{2}),(\d{3})(.*)$/gm,
    (_m, h1 = "", m1, ms1, arrow, h2 = "", m2, ms2, rest = "") =>
      `${h1}${m1}.${ms1}${arrow}${h2}${m2}.${ms2}${rest}`,
  );

  return `WEBVTT\n\n${converted.trim()}\n`;
}

export interface LrcLine {
  time: number | null;
  text: string;
}

const LRC_TIMESTAMP_REGEX = /^\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]\s*(.*)$/;

export function parseLrc(content: string): LrcLine[] {
  const rawLines = content
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n");

  const lines: LrcLine[] = [];
  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Skip metadata tags like [ar:Artist], [ti:Title], [al:Album]
    if (/^\[[a-z]{2,}:[^\]]*\]$/i.test(trimmed)) continue;

    const match = trimmed.match(LRC_TIMESTAMP_REGEX);
    if (match) {
      const minutes = Number.parseInt(match[1] ?? "0", 10);
      const seconds = Number.parseInt(match[2] ?? "0", 10);
      const fracRaw = match[3] ?? "0";
      const fracSeconds =
        fracRaw.length === 1
          ? Number.parseInt(fracRaw, 10) / 10
          : fracRaw.length === 2
            ? Number.parseInt(fracRaw, 10) / 100
            : Number.parseInt(fracRaw, 10) / 1000;
      const text = (match[4] ?? "").trim();
      if (!text) continue;
      lines.push({ time: minutes * 60 + seconds + fracSeconds, text });
    } else {
      lines.push({ time: null, text: trimmed });
    }
  }

  return lines.sort((a, b) => {
    if (a.time === null && b.time === null) return 0;
    if (a.time === null) return 1;
    if (b.time === null) return -1;
    return a.time - b.time;
  });
}
