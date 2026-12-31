import { execFile, spawn } from "child_process";
import { createReadStream, existsSync, statSync } from "fs";
import { stat } from "fs/promises";
import { basename, extname, resolve } from "path";
import { Readable } from "stream";
import { promisify } from "util";

import type { PlayerMediaPayload, PlayerMediaState } from "../schemas";

import {
  MEDIA_MIME_TYPES,
  MEDIA_PROTOCOL,
  PLAYER_FILE_EXTENSIONS,
  requiresTranscoding,
  resolveMediaMode,
} from "../player";
import { extractPgsSubtitleContent, extractWebVttContent } from "./subtitles";

const execFileAsync = promisify(execFile);

export interface EmbeddedMediaMetadata {
  title: string | null;
  uploader: string | null;
}

function unescapeFfmetadataValue(raw: string): string {
  let result = "";
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === "\\" && i + 1 < raw.length) {
      i += 1;
      result += raw[i];
    } else {
      result += raw[i];
    }
  }
  return result;
}

function findUnescapedEquals(line: string): number {
  for (let i = 0; i < line.length; i++) {
    if (line[i] === "\\") {
      i += 1;
      continue;
    }
    if (line[i] === "=") {
      return i;
    }
  }
  return -1;
}

function hasTrailingEscape(line: string): boolean {
  let backslashes = 0;
  for (let i = line.length - 1; i >= 0 && line[i] === "\\"; i--) {
    backslashes += 1;
  }
  return backslashes % 2 === 1;
}

export function parseFfmetadata(raw: string): Record<string, string> {
  const tags: Record<string, string> = {};
  const lines = raw.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || line.startsWith(";") || line.startsWith("#")) continue;

    const trimmed = line.trim();
    if (trimmed === "[STREAM]" || trimmed === "[CHAPTER]") {
      break;
    }

    const eqIndex = findUnescapedEquals(line);
    if (eqIndex <= 0) continue;

    const key = unescapeFfmetadataValue(line.slice(0, eqIndex))
      .trim()
      .toLowerCase();
    if (!key) continue;

    let valuePart = line.slice(eqIndex + 1);
    while (hasTrailingEscape(valuePart) && i + 1 < lines.length) {
      i += 1;
      valuePart = `${valuePart.slice(0, -1)}\n${lines[i]}`;
    }

    const value = unescapeFfmetadataValue(valuePart).trim();
    if (value && !(key in tags)) {
      tags[key] = value;
    }
  }

  return tags;
}

function firstNonEmptyTag(
  tags: Record<string, string>,
  keys: readonly string[],
): string | null {
  for (const key of keys) {
    const value = tags[key]?.trim();
    if (value) return value;
  }
  return null;
}

export async function readEmbeddedMediaMetadata(
  filePath: string,
  ffmpegBin: string,
): Promise<EmbeddedMediaMetadata> {
  const resolvedPath = resolve(filePath);
  if (!existsSync(resolvedPath)) {
    return { title: null, uploader: null };
  }

  try {
    const { stdout } = await execFileAsync(
      ffmpegBin,
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        resolvedPath,
        "-f",
        "ffmetadata",
        "-",
      ],
      {
        windowsHide: true,
        timeout: 3000,
        maxBuffer: 1024 * 1024,
      },
    );

    const tags = parseFfmetadata(stdout);
    return {
      title: firstNonEmptyTag(tags, ["title"]),
      uploader: firstNonEmptyTag(tags, [
        "uploader",
        "channel",
        "artist",
        "album_artist",
        "author",
        "creator",
      ]),
    };
  } catch {
    return { title: null, uploader: null };
  }
}

export async function extractEmbeddedCoverArt(
  filePath: string,
  ffmpegBin: string,
): Promise<string | null> {
  const resolvedPath = resolve(filePath);
  if (!existsSync(resolvedPath)) {
    return null;
  }

  try {
    const { stdout } = await execFileAsync(
      ffmpegBin,
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        resolvedPath,
        "-map",
        "0:v:0",
        "-an",
        "-vframes",
        "1",
        "-c:v",
        "mjpeg",
        "-q:v",
        "3",
        "-f",
        "image2pipe",
        "-",
      ],
      {
        windowsHide: true,
        timeout: 4000,
        maxBuffer: 10 * 1024 * 1024,
        encoding: "buffer",
      },
    );

    if (!stdout || stdout.length === 0) {
      return null;
    }
    return `data:image/jpeg;base64,${stdout.toString("base64")}`;
  } catch {
    return null;
  }
}

export function getMediaFileFromArgs(args: readonly string[]): string | null {
  for (const arg of args) {
    if (!arg || arg.startsWith("--")) continue;
    const filePath = resolve(arg);
    if (!PLAYER_FILE_EXTENSIONS.has(extname(filePath).toLowerCase())) continue;
    try {
      if (existsSync(filePath) && statSync(filePath).isFile()) return filePath;
    } catch {
      // Ignore paths that disappeared or cannot be accessed.
    }
  }
  return null;
}

export function parseFfmpegDuration(stderr: string): number | null {
  const match = /Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(stderr);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const total = hours * 3600 + minutes * 60 + seconds;
  return Number.isFinite(total) && total > 0 ? total : null;
}

export function parseFfmpegMediaQuality(
  stderr: string,
  mode: "video" | "audio",
): string | null {
  const lines = stderr.split(/\r?\n/);

  if (mode === "video") {
    for (const line of lines) {
      if (!/^\s*Stream\s+#0:\d+.*:\s*Video:/i.test(line)) continue;
      if (/\(attached pic\)/i.test(line)) continue;
      const resMatch = /,\s*(\d{2,5})x(\d{2,5})(?:[\s,[])/.exec(line);
      if (resMatch) {
        const height = Number(resMatch[2]);
        if (Number.isFinite(height) && height > 0) {
          return `${height}p`;
        }
      }
    }
    return null;
  }

  for (const line of lines) {
    if (!/^\s*Stream\s+#0:\d+.*:\s*Audio:/i.test(line)) continue;
    const bitrateMatch = /(\d+)\s*kb\/s/i.exec(line);
    if (bitrateMatch) {
      return `${bitrateMatch[1]} kbps`;
    }
    const sampleRateMatch = /(\d+)\s*Hz/i.exec(line);
    if (sampleRateMatch) {
      const khz = Number(sampleRateMatch[1]) / 1000;
      const formatted = Number.isInteger(khz) ? String(khz) : khz.toFixed(1);
      return `${formatted} kHz`;
    }
  }

  const totalBitrateMatch = /bitrate:\s*(\d+)\s*kb\/s/i.exec(stderr);
  if (totalBitrateMatch) {
    return `${totalBitrateMatch[1]} kbps`;
  }

  return null;
}

export async function probeMediaDuration(
  filePath: string,
  ffmpegBin: string,
): Promise<number | null> {
  const info = await probeMediaInfo(filePath, ffmpegBin, "video");
  return info.duration;
}

export async function probeMediaInfo(
  filePath: string,
  ffmpegBin: string,
  mode: "video" | "audio",
): Promise<{ duration: number | null; quality: string | null }> {
  const resolvedPath = resolve(filePath);
  if (!existsSync(resolvedPath)) {
    return { duration: null, quality: null };
  }

  const parse = (stderr: string) => ({
    duration: parseFfmpegDuration(stderr),
    quality: parseFfmpegMediaQuality(stderr, mode),
  });

  try {
    const res = await execFileAsync(
      ffmpegBin,
      ["-hide_banner", "-i", resolvedPath],
      {
        windowsHide: true,
        timeout: 3000,
        maxBuffer: 1024 * 1024,
      },
    );
    return parse(res.stderr || "");
  } catch (err) {
    if (
      err &&
      typeof err === "object" &&
      "stderr" in err &&
      typeof (err as { stderr: unknown }).stderr === "string"
    ) {
      return parse((err as { stderr: string }).stderr);
    }
    return { duration: null, quality: null };
  }
}

export function buildPlayerMediaState(
  input: string | PlayerMediaPayload,
  allowedMediaPaths: Set<string>,
  mediaProtocol: string = MEDIA_PROTOCOL,
): PlayerMediaState {
  const payload: PlayerMediaPayload =
    typeof input === "string" ? { filePath: input } : input;
  const resolvedPath = resolve(payload.filePath);
  let exists = false;
  try {
    exists = existsSync(resolvedPath) && statSync(resolvedPath).isFile();
  } catch {
    exists = false;
  }

  allowedMediaPaths.add(resolvedPath);
  const mode = resolveMediaMode(resolvedPath, payload.mode);
  const transcoded = mode === "video" && requiresTranscoding(resolvedPath);

  return {
    filePath: resolvedPath,
    mediaUrl: `${mediaProtocol}://local/media?path=${encodeURIComponent(resolvedPath)}${transcoded ? "&transcode=1" : ""}`,
    title: payload.title?.trim() || basename(resolvedPath),
    uploader: payload.uploader?.trim() || null,
    thumbnail: payload.thumbnail ?? null,
    mode,
    exists,
    ...(transcoded ? { transcoded: true } : {}),
  };
}

export async function resolvePlayerMediaState(
  input: string | PlayerMediaPayload,
  allowedMediaPaths: Set<string>,
  ffmpegBin: string,
  mediaProtocol: string = MEDIA_PROTOCOL,
): Promise<PlayerMediaState> {
  const payload: PlayerMediaPayload =
    typeof input === "string" ? { filePath: input } : input;
  const baseState = buildPlayerMediaState(
    payload,
    allowedMediaPaths,
    mediaProtocol,
  );

  const hasExplicitTitle = Boolean(payload.title?.trim());
  const hasExplicitUploader = Boolean(payload.uploader?.trim());

  if (!baseState.exists) {
    return baseState;
  }

  const needsMetadata = !(hasExplicitTitle && hasExplicitUploader);
  const needsCoverArt = baseState.mode === "audio" && !baseState.thumbnail;
  const needsDuration = Boolean(baseState.transcoded);
  const needsQuality = !baseState.quality;

  if (!needsMetadata && !needsCoverArt && !needsDuration && !needsQuality) {
    return baseState;
  }

  const [embedded, coverArt, probed] = await Promise.all([
    needsMetadata
      ? readEmbeddedMediaMetadata(baseState.filePath, ffmpegBin)
      : Promise.resolve({ title: null, uploader: null }),
    needsCoverArt
      ? extractEmbeddedCoverArt(baseState.filePath, ffmpegBin)
      : Promise.resolve(null),
    needsDuration || needsQuality
      ? probeMediaInfo(baseState.filePath, ffmpegBin, baseState.mode)
      : Promise.resolve({ duration: null, quality: null }),
  ]);

  return {
    ...baseState,
    title: hasExplicitTitle
      ? baseState.title
      : embedded.title || baseState.title,
    uploader: hasExplicitUploader
      ? baseState.uploader
      : embedded.uploader || baseState.uploader,
    thumbnail: baseState.thumbnail || coverArt || null,
    ...(needsQuality && probed.quality ? { quality: probed.quality } : {}),
    ...(needsDuration ? { duration: probed.duration } : {}),
  };
}

export interface MediaProtocolHandlerOptions {
  allowedMediaPaths: Set<string>;
  allowedSubtitlePaths: Set<string>;
  subtitleCache: Map<string, string>;
  getFfmpegBin: () => Promise<string>;
}

export function createMediaProtocolHandler({
  allowedMediaPaths,
  allowedSubtitlePaths,
  subtitleCache,
  getFfmpegBin,
}: MediaProtocolHandlerOptions): (request: Request) => Promise<Response> {
  return async (request: Request) => {
    let parsed: URL;
    try {
      parsed = new URL(request.url);
    } catch {
      return new Response("Bad Request", { status: 400 });
    }

    const targetPath = parsed.searchParams.get("path");
    if (!targetPath) {
      return new Response("Bad Request", { status: 400 });
    }

    const resolvedPath = resolve(targetPath);

    if (parsed.pathname === "/subtitle") {
      const streamParam = parsed.searchParams.get("stream");
      const streamIndex =
        streamParam !== null && /^\d+$/.test(streamParam)
          ? Number(streamParam)
          : null;

      if (streamIndex !== null) {
        if (!allowedMediaPaths.has(resolvedPath)) {
          return new Response("Forbidden", { status: 403 });
        }
      } else if (!allowedSubtitlePaths.has(resolvedPath)) {
        return new Response("Forbidden", { status: 403 });
      }

      if (streamIndex !== null && parsed.searchParams.get("format") === "pgs") {
        try {
          const ffmpegBin = await getFfmpegBin();
          const sup = await extractPgsSubtitleContent(
            resolvedPath,
            streamIndex,
            ffmpegBin,
          );
          const origin = request.headers.get("Origin");
          return new Response(new Uint8Array(sup), {
            status: 200,
            headers: {
              "Content-Type": "application/octet-stream",
              "Cache-Control": "no-store",
              ...(origin &&
              (origin === "null" ||
                /^https?:\/\/localhost(?::\d+)?$/.test(origin))
                ? { "Access-Control-Allow-Origin": origin }
                : {}),
            },
          });
        } catch {
          return new Response("Failed to load PGS subtitle", { status: 500 });
        }
      }

      try {
        const ffmpegBin = await getFfmpegBin();
        const vtt = await extractWebVttContent(
          resolvedPath,
          streamIndex,
          ffmpegBin,
          subtitleCache,
        );
        const origin = request.headers.get("Origin");
        return new Response(vtt, {
          status: 200,
          headers: {
            "Content-Type": "text/vtt; charset=utf-8",
            "Cache-Control": "no-store",
            ...(origin &&
            (origin === "null" ||
              /^https?:\/\/localhost(?::\d+)?$/.test(origin))
              ? { "Access-Control-Allow-Origin": origin }
              : {}),
          },
        });
      } catch {
        return new Response("Failed to load subtitle", { status: 500 });
      }
    }

    if (parsed.pathname === "/thumbnail") {
      if (!allowedMediaPaths.has(resolvedPath)) {
        return new Response("Forbidden", { status: 403 });
      }

      let fileStat;
      try {
        fileStat = await stat(resolvedPath);
      } catch {
        return new Response("Not Found", { status: 404 });
      }

      if (!fileStat.isFile()) {
        return new Response("Not Found", { status: 404 });
      }

      const ffmpegBin = await getFfmpegBin();
      const extractFrame = (seekSeconds: number) =>
        new Promise<{ buffer: Buffer | null; timedOut: boolean }>(
          (resolvePromise) => {
            const args = [
              "-hide_banner",
              "-loglevel",
              "error",
              ...(seekSeconds > 0 ? ["-ss", String(seekSeconds)] : []),
              "-i",
              resolvedPath,
              "-frames:v",
              "1",
              "-vf",
              "scale=320:-2",
              "-q:v",
              "4",
              "-f",
              "image2",
              "pipe:1",
            ];

            const proc = spawn(ffmpegBin, args, {
              windowsHide: true,
              stdio: ["ignore", "pipe", "ignore"],
            });

            let settled = false;
            const chunks: Buffer[] = [];
            const finish = (buffer: Buffer | null, timedOut = false) => {
              if (settled) return;
              settled = true;
              clearTimeout(timer);
              resolvePromise({ buffer, timedOut });
            };

            const timer = setTimeout(() => {
              if (!proc.killed) {
                proc.kill();
              }
              finish(null, true);
            }, 5000);

            proc.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
            proc.on("error", () => finish(null));
            proc.on("close", (code) => {
              if (code === 0 && chunks.length > 0) {
                finish(Buffer.concat(chunks));
              } else {
                finish(null);
              }
            });
          },
        );

      const first = await extractFrame(1);
      const jpeg = first.timedOut
        ? null
        : (first.buffer ?? (await extractFrame(0)).buffer);
      if (!jpeg) {
        return new Response("Not Found", { status: 404 });
      }

      return new Response(new Uint8Array(jpeg), {
        status: 200,
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    if (!allowedMediaPaths.has(resolvedPath)) {
      return new Response("Forbidden", { status: 403 });
    }

    let fileStat;
    try {
      fileStat = await stat(resolvedPath);
    } catch {
      return new Response("Not Found", { status: 404 });
    }

    if (!fileStat.isFile()) {
      return new Response("Not Found", { status: 404 });
    }

    if (parsed.searchParams.get("transcode") === "1") {
      if (request.method === "HEAD") {
        return new Response(null, {
          status: 200,
          headers: {
            "Content-Type": "video/mp4",
            "Accept-Ranges": "none",
            "Cache-Control": "no-store",
          },
        });
      }

      const startParam = Number(parsed.searchParams.get("start") ?? "0");
      const startSeconds =
        Number.isFinite(startParam) && startParam > 0 ? startParam : 0;
      const ffmpegBin = await getFfmpegBin();
      const args = [
        "-hide_banner",
        "-loglevel",
        "error",
        ...(startSeconds > 0 ? ["-ss", startSeconds.toFixed(3)] : []),
        "-i",
        resolvedPath,
        "-map",
        "0:v:0",
        "-map",
        "0:a:0?",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-tune",
        "zerolatency",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ac",
        "2",
        "-movflags",
        "frag_keyframe+empty_moov+default_base_moof",
        "-f",
        "mp4",
        "pipe:1",
      ];

      const ffmpegProc = spawn(ffmpegBin, args, {
        windowsHide: true,
        stdio: ["ignore", "pipe", "ignore"],
      });

      let killed = false;
      const stopProcess = () => {
        if (killed) return;
        killed = true;
        if (!ffmpegProc.killed) {
          ffmpegProc.kill();
        }
      };

      request.signal.addEventListener("abort", stopProcess, { once: true });

      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          let closed = false;
          const closeStream = () => {
            if (closed) return;
            closed = true;
            request.signal.removeEventListener("abort", stopProcess);
            try {
              controller.close();
            } catch {
              // Ignore if already closed or cancelled
            }
          };

          ffmpegProc.stdout.on("data", (chunk: Buffer) => {
            if (closed) return;
            try {
              controller.enqueue(new Uint8Array(chunk));
            } catch {
              stopProcess();
              closeStream();
            }
          });

          ffmpegProc.stdout.once("end", closeStream);
          ffmpegProc.stdout.once("error", () => {
            stopProcess();
            closeStream();
          });
          ffmpegProc.once("error", (err) => {
            if (closed) return;
            closed = true;
            request.signal.removeEventListener("abort", stopProcess);
            try {
              controller.error(err);
            } catch {
              // Ignore if already closed or cancelled
            }
          });
          ffmpegProc.once("close", closeStream);
        },
        cancel() {
          stopProcess();
        },
      });

      return new Response(stream, {
        status: 200,
        headers: {
          "Content-Type": "video/mp4",
          "Accept-Ranges": "none",
          "Cache-Control": "no-store",
        },
      });
    }

    const totalSize = fileStat.size;
    const ext = extname(resolvedPath).toLowerCase();
    const contentType = MEDIA_MIME_TYPES[ext] ?? "application/octet-stream";
    const rangeHeader = request.headers.get("range");

    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
      if (!match) {
        return new Response("Range Not Satisfiable", {
          status: 416,
          headers: { "Content-Range": `bytes */${totalSize}` },
        });
      }

      const startStr = match[1];
      const endStr = match[2];
      let start: number;
      let end: number;

      if (startStr === "" && endStr !== "") {
        const suffixLength = Number(endStr);
        start = Math.max(totalSize - suffixLength, 0);
        end = totalSize - 1;
      } else {
        start = startStr ? Number(startStr) : 0;
        end = endStr ? Math.min(Number(endStr), totalSize - 1) : totalSize - 1;
      }

      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        start >= totalSize ||
        end < start
      ) {
        return new Response("Range Not Satisfiable", {
          status: 416,
          headers: { "Content-Range": `bytes */${totalSize}` },
        });
      }

      if (request.method === "HEAD") {
        return new Response(null, {
          status: 206,
          headers: {
            "Content-Type": contentType,
            "Content-Length": String(end - start + 1),
            "Content-Range": `bytes ${start}-${end}/${totalSize}`,
            "Accept-Ranges": "bytes",
          },
        });
      }

      const nodeStream = createReadStream(resolvedPath, { start, end });
      nodeStream.on("error", () => {});
      return new Response(
        Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>,
        {
          status: 206,
          headers: {
            "Content-Type": contentType,
            "Content-Length": String(end - start + 1),
            "Content-Range": `bytes ${start}-${end}/${totalSize}`,
            "Accept-Ranges": "bytes",
          },
        },
      );
    }

    if (request.method === "HEAD") {
      return new Response(null, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(totalSize),
          "Accept-Ranges": "bytes",
        },
      });
    }

    const nodeStream = createReadStream(resolvedPath);
    nodeStream.on("error", () => {});
    return new Response(
      Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>,
      {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(totalSize),
          "Accept-Ranges": "bytes",
        },
      },
    );
  };
}
