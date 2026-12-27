import { Effect } from "effect";
import { z } from "zod/v4";

import { InvalidUrlError } from "@ytd/shared";
import type { DownloadItem } from "@ytd/shared";

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "--:--";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatViews(views: number | null): string {
  if (views === null || !Number.isFinite(views)) return "";
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M views`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1)}K views`;
  return `${views} views`;
}

export function isActiveDownloadStatus(
  status: DownloadItem["status"],
): boolean {
  return (
    status === "queued" ||
    status === "downloading" ||
    status === "post-processing"
  );
}

export function isValidHttpUrl(
  value: string,
): Effect.Effect<URL, InvalidUrlError, never> {
  const httpUrl = z.url({ protocol: new RegExp("/^https?$/") });
  return Effect.suspend(() => {
    const result = httpUrl.safeParse(value);
    return result.success
      ? Effect.succeed(new URL(result.data))
      : Effect.fail(
          new InvalidUrlError({
            input: value,
            issues: z.prettifyError(result.error),
          }),
        );
  });
}
