import { execFile } from "child_process";
import { readdir, readFile } from "fs/promises";
import { basename, dirname, extname, join, resolve } from "path";
import { promisify } from "util";

import type { PlayerSubtitleTrack } from "../schemas";

import {
  SUBTITLE_EXTENSIONS,
  convertSrtToVtt,
  formatLanguageLabel,
  parseFfmpegSubtitleStreams,
} from "../player";

const execFileAsync = promisify(execFile);

function buildSubtitleLabel(
  language: string,
  title: string | undefined,
  fallbackIndex: number,
): string {
  const cleanTitle = title?.trim();
  const isGenericHandler =
    !cleanTitle ||
    /^(subtitlehandler|gpac iso subtitle handler)$/i.test(cleanTitle);

  if (!isGenericHandler && cleanTitle) {
    return cleanTitle;
  }

  if (language && language.toLowerCase() !== "und") {
    return formatLanguageLabel(language);
  }

  return `Subtitle ${fallbackIndex}`;
}

async function runFfmpegProbeStderr(
  ffmpegBin: string,
  filePath: string,
): Promise<string> {
  try {
    const res = await execFileAsync(
      ffmpegBin,
      ["-hide_banner", "-i", filePath],
      {
        windowsHide: true,
        maxBuffer: 1024 * 1024 * 4,
      },
    );
    return res.stderr || "";
  } catch (err) {
    if (
      err &&
      typeof err === "object" &&
      "stderr" in err &&
      typeof (err as { stderr: unknown }).stderr === "string"
    ) {
      return (err as { stderr: string }).stderr;
    }
    return "";
  }
}

export function buildSidecarSubtitleTrack(
  subtitlePath: string,
  mediaProtocol: string,
  videoStem?: string,
): PlayerSubtitleTrack {
  const resolved = resolve(subtitlePath);
  const ext = extname(resolved);
  const fileStem = basename(resolved, ext);

  let rawLang = "";
  if (videoStem && fileStem.length > videoStem.length) {
    rawLang = fileStem.slice(videoStem.length).replace(/^[._-]+/, "");
  } else {
    const parts = fileStem.split(".");
    if (parts.length > 1) {
      rawLang = parts[parts.length - 1] ?? "";
    }
  }

  const language = rawLang || "und";
  const label = rawLang
    ? formatLanguageLabel(rawLang)
    : basename(resolved, ext);

  return {
    id: `sidecar:${resolved}`,
    label,
    language,
    src: `${mediaProtocol}://local/subtitle?path=${encodeURIComponent(resolved)}`,
    source: "sidecar",
  };
}

export async function discoverSubtitlesForVideo(
  videoPath: string,
  ffmpegBin: string,
  mediaProtocol: string,
  allowedSubtitlePaths: Set<string>,
): Promise<PlayerSubtitleTrack[]> {
  const resolvedVideo = resolve(videoPath);
  const tracks: PlayerSubtitleTrack[] = [];

  const stderr = await runFfmpegProbeStderr(ffmpegBin, resolvedVideo);
  const embedded = parseFfmpegSubtitleStreams(stderr);
  embedded.forEach((stream, idx) => {
    const label = buildSubtitleLabel(stream.language, stream.title, idx + 1);
    tracks.push({
      id: `embedded:${stream.streamIndex}`,
      label,
      language: stream.language,
      src: `${mediaProtocol}://local/subtitle?path=${encodeURIComponent(resolvedVideo)}&stream=${stream.streamIndex}${stream.format === "pgs" ? "&format=pgs" : ""}`,
      source: "embedded",
      ...(stream.format === "pgs" ? { format: "pgs" as const } : {}),
    });
  });

  try {
    const dir = dirname(resolvedVideo);
    const videoStem = basename(resolvedVideo, extname(resolvedVideo));
    const entries = await readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = extname(entry.name).toLowerCase();
      if (!SUBTITLE_EXTENSIONS.has(ext)) continue;

      const subStem = basename(entry.name, extname(entry.name));
      const matchesVideo =
        subStem === videoStem ||
        subStem.startsWith(`${videoStem}.`) ||
        subStem.startsWith(`${videoStem}_`) ||
        subStem.startsWith(`${videoStem}-`);

      if (!matchesVideo) continue;

      const subPath = resolve(join(dir, entry.name));
      allowedSubtitlePaths.add(subPath);
      tracks.push(buildSidecarSubtitleTrack(subPath, mediaProtocol, videoStem));
    }
  } catch {
    // Directory scan failure is non-fatal
  }

  return tracks;
}

export async function extractPgsSubtitleContent(
  targetPath: string,
  streamIndex: number,
  ffmpegBin: string,
): Promise<Buffer> {
  const resolved = resolve(targetPath);
  const { stdout } = await execFileAsync(
    ffmpegBin,
    [
      "-v",
      "error",
      "-i",
      resolved,
      "-map",
      `0:${streamIndex}`,
      "-c:s",
      "copy",
      "-f",
      "sup",
      "pipe:1",
    ],
    { windowsHide: true, encoding: "buffer", maxBuffer: 1024 * 1024 * 100 },
  );
  return stdout as Buffer;
}

export async function extractWebVttContent(
  targetPath: string,
  streamIndex: number | null,
  ffmpegBin: string,
  cache: Map<string, string>,
): Promise<string> {
  const resolved = resolve(targetPath);
  const cacheKey =
    streamIndex !== null ? `${resolved}::stream:${streamIndex}` : resolved;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  let vttContent: string;

  if (streamIndex !== null) {
    const { stdout } = await execFileAsync(
      ffmpegBin,
      [
        "-v",
        "error",
        "-i",
        resolved,
        "-map",
        `0:${streamIndex}`,
        "-f",
        "webvtt",
        "pipe:1",
      ],
      {
        windowsHide: true,
        maxBuffer: 1024 * 1024 * 20,
      },
    );
    vttContent = stdout.startsWith("WEBVTT")
      ? stdout
      : `WEBVTT\n\n${stdout.trim()}\n`;
  } else {
    const ext = extname(resolved).toLowerCase();
    if (ext === ".vtt") {
      vttContent = await readFile(resolved, "utf-8");
    } else if (ext === ".srt") {
      const raw = await readFile(resolved, "utf-8");
      vttContent = convertSrtToVtt(raw);
    } else {
      const { stdout } = await execFileAsync(
        ffmpegBin,
        ["-v", "error", "-i", resolved, "-f", "webvtt", "pipe:1"],
        {
          windowsHide: true,
          maxBuffer: 1024 * 1024 * 20,
        },
      );
      vttContent = stdout.startsWith("WEBVTT")
        ? stdout
        : `WEBVTT\n\n${stdout.trim()}\n`;
    }
  }

  if (cache.size >= 50) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(cacheKey, vttContent);

  return vttContent;
}
