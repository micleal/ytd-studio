import { Data } from "effect";

export class SettingsWriteError extends Data.TaggedError("SettingsWriteError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class HistoryWriteError extends Data.TaggedError("HistoryWriteError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class SavedQueueWriteError extends Data.TaggedError(
  "SavedQueueWriteError",
)<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class PlaylistWriteError extends Data.TaggedError("PlaylistWriteError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class MetadataFetchError extends Data.TaggedError("MetadataFetchError")<{
  readonly url: string;
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class DownloadError extends Data.TaggedError("DownloadError")<{
  readonly id: string;
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class TooManyRequestError extends Data.TaggedError(
  "TooManyRequestError",
)<{
  readonly id: string;
  readonly message: string;
  cause?: unknown;
}> {}

export class InvalidUrlError extends Data.TaggedError("InvalidUrlError")<{
  input: unknown;
  issues: string;
}> {}

export class RemoteServerError extends Data.TaggedError("RemoteServerError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class IpcError extends Data.TaggedError("IpcError")<{
  readonly channel: string;
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class LocalFontsError extends Data.TaggedError("LocalFontsError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}
