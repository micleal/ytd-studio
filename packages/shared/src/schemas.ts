import { Schema } from "effect";

export const DeleteFromSchema = Schema.Literals(["disk", "library"]);
export type DeleteFrom = typeof DeleteFromSchema.Type;

export const DownloadModeSchema = Schema.Literals(["video", "audio"]);
export type DownloadMode = typeof DownloadModeSchema.Type;

export const VideoQualitySchema = Schema.Literals([
  "best",
  "2160",
  "1440",
  "1080",
  "720",
  "480",
  "360",
]);
export type VideoQuality = typeof VideoQualitySchema.Type;

export const VideoFormatSchema = Schema.Literals(["mp4", "mkv", "webm"]);
export type VideoFormat = typeof VideoFormatSchema.Type;

export const SubtitleSourceSchema = Schema.Literals(["write", "generated"]);
export type SubtitleSource = typeof SubtitleSourceSchema.Type;

export const SubtitleTrackSchema = Schema.Struct({
  language: Schema.String,
  label: Schema.String,
  source: SubtitleSourceSchema,
});
export type SubtitleTrack = typeof SubtitleTrackSchema.Type;

export const AudioFormatSchema = Schema.Literals([
  "mp3",
  "m4a",
  "opus",
  "flac",
  "wav",
]);
export type AudioFormat = typeof AudioFormatSchema.Type;

export const AudioQualitySchema = Schema.Literals([
  "0",
  "320K",
  "192K",
  "128K",
]);
export type AudioQuality = typeof AudioQualitySchema.Type;

export const ThemeModeSchema = Schema.Literals(["system", "dark", "light"]);
export type ThemeMode = typeof ThemeModeSchema.Type;

export const PlayerTitleBarStyleSchema = Schema.Literals([
  "overlay",
  "classic",
]);
export type PlayerTitleBarStyle = typeof PlayerTitleBarStyleSchema.Type;

export const CookiesBrowserSchema = Schema.Literals([
  "none",
  "brave",
  "chrome",
  "chromium",
  "edge",
  "firefox",
  "helium",
  "opera",
  "safari",
  "vivaldi",
  "whale",
  "zen",
]);
export type CookiesBrowser = typeof CookiesBrowserSchema.Type;

export const BinaryStatusSchema = Schema.Struct({
  ytDlpAvailable: Schema.Boolean,
  ytDlpVersion: Schema.NullOr(Schema.String),
  ffmpegAvailable: Schema.Boolean,
  ffmpegVersion: Schema.NullOr(Schema.String),
});
export type BinaryStatus = typeof BinaryStatusSchema.Type;

export const PlaylistEntrySchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  url: Schema.String,
  thumbnail: Schema.NullOr(Schema.String),
  uploader: Schema.String,
});

export const VideoMetadataSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  uploader: Schema.String,
  duration: Schema.NullOr(Schema.Number),
  viewCount: Schema.NullOr(Schema.Number),
  uploadDate: Schema.NullOr(Schema.String),
  thumbnail: Schema.NullOr(Schema.String),
  webpageUrl: Schema.String,
  extractor: Schema.String,
  isPlaylist: Schema.Boolean,
  playlistCount: Schema.NullOr(Schema.Number),
  playlistEntries: Schema.optional(Schema.Array(PlaylistEntrySchema)),
  subtitleTracks: Schema.Array(SubtitleTrackSchema),
});
export type VideoMetadata = typeof VideoMetadataSchema.Type;

export const DownloadOptionsSchema = Schema.Struct({
  mode: DownloadModeSchema,
  videoQuality: VideoQualitySchema,
  videoFormat: VideoFormatSchema,
  audioFormat: AudioFormatSchema,
  audioQuality: AudioQualitySchema,
  outputDir: Schema.String,
  embedSubtitles: Schema.Boolean,
  subtitleTracks: Schema.optional(Schema.Array(SubtitleTrackSchema)),
  embedThumbnail: Schema.Boolean,
  embedMetadata: Schema.Boolean,
  sponsorBlock: Schema.Boolean,
  downloadPlaylist: Schema.Boolean,
  customFileName: Schema.optional(Schema.String),
});
export type DownloadOptions = typeof DownloadOptionsSchema.Type;

export const DownloadStatusSchema = Schema.Literals([
  "queued",
  "downloading",
  "post-processing",
  "completed",
  "error",
  "cancelled",
]);
export type DownloadStatus = typeof DownloadStatusSchema.Type;

export const DownloadProgressEventSchema = Schema.Struct({
  id: Schema.String,
  status: Schema.optional(DownloadStatusSchema),
  progress: Schema.optional(Schema.Number),
  speed: Schema.optional(Schema.String),
  eta: Schema.optional(Schema.String),
  totalSize: Schema.optional(Schema.String),
  filePath: Schema.optional(Schema.String),
  playlistFiles: Schema.optional(
    Schema.Array(Schema.Struct({ index: Schema.Number, path: Schema.String })),
  ),
  playlistProgress: Schema.optional(
    Schema.Struct({
      index: Schema.Number,
      status: DownloadStatusSchema,
      progress: Schema.Number,
      speed: Schema.String,
      eta: Schema.String,
    }),
  ),
  playlistIndex: Schema.optional(Schema.Number),
  currentPlaylistIndex: Schema.optional(Schema.Number),
  playlistEntry: Schema.optional(
    Schema.Struct({
      index: Schema.Number,
      video: PlaylistEntrySchema,
    }),
  ),
  error: Schema.optional(Schema.String),
  logLine: Schema.optional(Schema.String),
});
export type DownloadProgressEvent = typeof DownloadProgressEventSchema.Type;

export const DownloadItemSchema = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  title: Schema.String,
  thumbnail: Schema.NullOr(Schema.String),
  playlistEntries: Schema.optional(Schema.Array(PlaylistEntrySchema)),
  playlistFiles: Schema.optional(
    Schema.Array(Schema.Struct({ index: Schema.Number, path: Schema.String })),
  ),
  playlistProgress: Schema.optional(
    Schema.Array(
      Schema.Struct({
        index: Schema.Number,
        status: DownloadStatusSchema,
        progress: Schema.Number,
        speed: Schema.String,
        eta: Schema.String,
      }),
    ),
  ),
  playlistIndex: Schema.optional(Schema.Number),
  currentPlaylistIndex: Schema.optional(Schema.Number),
  uploader: Schema.String,
  status: DownloadStatusSchema,
  progress: Schema.Number,
  speed: Schema.String,
  eta: Schema.String,
  totalSize: Schema.String,
  outputDir: Schema.String,
  filePath: Schema.NullOr(Schema.String),
  options: DownloadOptionsSchema,
  error: Schema.NullOr(Schema.String),
  logs: Schema.Array(Schema.String),
  createdAt: Schema.Number,
  hidden: Schema.optional(Schema.Boolean),
});
export type DownloadItem = typeof DownloadItemSchema.Type;

export const SubtitleColorSchema = Schema.Literals(["white", "yellow"]);
export type SubtitleColor = typeof SubtitleColorSchema.Type;

export const PlayerSettingsSchema = Schema.Struct({
  ffmpegPath: Schema.String,
  theme: ThemeModeSchema,
  subtitleFontSize: Schema.Number,
  subtitleBackgroundEnabled: Schema.Boolean,
  subtitleColor: SubtitleColorSchema,
  volume: Schema.Number,
});
export type PlayerSettings = typeof PlayerSettingsSchema.Type;

export const YtDlpCheckIntervalSchema = Schema.Literals([
  "daily",
  "weekly",
  "monthly",
]);
export type YtDlpCheckInterval = typeof YtDlpCheckIntervalSchema.Type;

export const DebugPreferencesSchema = Schema.Struct({
  ytDlpDebugMode: Schema.Boolean,
});
export type DebugPreferences = typeof DebugPreferencesSchema.Type;

export const DEFAULT_DEBUG_PREFERENCES: DebugPreferences = {
  ytDlpDebugMode: false,
};

export const UpdateChannelSchema = Schema.Literals([
  "release",
  "beta",
  "alpha",
]);
export type UpdateChannel = typeof UpdateChannelSchema.Type;

export const AppSettingsSchema = Schema.Struct({
  outputDir: Schema.String,
  domainDownloadDirs: Schema.Record(Schema.String, Schema.String),
  ytDlpPath: Schema.String,
  ffmpegPath: Schema.String,
  ytDlpCheckInterval: YtDlpCheckIntervalSchema,
  ytDlpDebugMode: Schema.Boolean,
  lastYtDlpCheckAt: Schema.NullOr(Schema.Number),
  cookiesFromBrowser: CookiesBrowserSchema,
  videoQuality: VideoQualitySchema,
  videoFormat: VideoFormatSchema,
  theme: ThemeModeSchema,
  playerTitleBarStyle: PlayerTitleBarStyleSchema,
  saveDownloadHistory: Schema.Boolean,
  autoAnalyzeUrl: Schema.Boolean,
  closeToTaskbar: Schema.Boolean,
  startMinimizedToTray: Schema.Boolean,
  launchAtStartup: Schema.Boolean,
  subtitleFontSize: Schema.Number,
  subtitleBackgroundEnabled: Schema.Boolean,
  subtitleColor: SubtitleColorSchema,
  volume: Schema.Number,
  hardwareAcceleration: Schema.Boolean,
  directCompositionOverlays: Schema.Boolean,
  updateChannel: UpdateChannelSchema,
});
export type AppSettings = typeof AppSettingsSchema.Type;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  outputDir: "downloads",
  domainDownloadDirs: {},
  ytDlpPath: "yt-dlp",
  ffmpegPath: "ffmpeg",
  ytDlpCheckInterval: "weekly",
  lastYtDlpCheckAt: null,
  ytDlpDebugMode: false,
  autoAnalyzeUrl: true,
  closeToTaskbar: false,
  cookiesFromBrowser: "none",
  saveDownloadHistory: true,
  videoQuality: "1080",
  videoFormat: "mp4",
  startMinimizedToTray: false,
  launchAtStartup: false,
  subtitleFontSize: 16,
  subtitleBackgroundEnabled: true,
  subtitleColor: "white",
  theme: "system",
  playerTitleBarStyle: "overlay",
  volume: 1,
  hardwareAcceleration: true,
  directCompositionOverlays: true,
  updateChannel: "release",
};

export interface StartDownloadPayload {
  id: string;
  url: string;
  options: DownloadOptions;
  title?: string;
  thumbnail?: string | null;
  uploader?: string;
  createdAt?: number;
}

export interface PlayerMediaPayload {
  filePath: string;
  title?: string;
  uploader?: string;
  thumbnail?: string | null;
  mode?: DownloadMode;
}

export interface PlayerMediaState {
  filePath: string;
  mediaUrl: string;
  title: string;
  uploader: string | null;
  thumbnail: string | null;
  mode: DownloadMode;
  exists: boolean;
  duration?: number | null;
  quality?: string | null;
  transcoded?: boolean;
}

export interface PlayerSubtitleTrack {
  id: string;
  label: string;
  language: string;
  src: string;
  source: "embedded" | "sidecar";
  format?: "pgs";
}

export const MediaPayloadSchema = Schema.Struct({
  filepath: Schema.String,
  title: Schema.String,
  author: Schema.optional(Schema.String),
  uploader: Schema.optional(Schema.String),
  thumbnail: Schema.optional(Schema.NullOr(Schema.String)),
  mode: Schema.optional(DownloadModeSchema),
  originalUrl: Schema.optional(Schema.String),
  missing: Schema.optional(Schema.Boolean),
});
export type MediaPayload = typeof MediaPayloadSchema.Type;

export const PlayerMediaPlaylistSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  src: Schema.String,
  medias: Schema.Array(MediaPayloadSchema),
});
export type PlayerMediaPlaylist = typeof PlayerMediaPlaylistSchema.Type;

export const UpdateStatusSchema = Schema.Literals([
  "idle",
  "checking",
  "available",
  "not-available",
  "downloading",
  "downloaded",
  "error",
]);
export type UpdateStatus = typeof UpdateStatusSchema.Type;

export const UpdateStateSchema = Schema.Struct({
  status: UpdateStatusSchema,
  currentVersion: Schema.String,
  channel: UpdateChannelSchema,
  availableVersion: Schema.NullOr(Schema.String),
  downloadProgress: Schema.NullOr(Schema.Number),
  downloadedBytes: Schema.NullOr(Schema.Number),
  totalBytes: Schema.NullOr(Schema.Number),
  lastCheckedAt: Schema.NullOr(Schema.Number),
  error: Schema.NullOr(Schema.String),
});
export type UpdateState = typeof UpdateStateSchema.Type;
