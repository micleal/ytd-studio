import { createReadStream, existsSync, statSync } from "fs";
import { stat } from "fs/promises";
import { basename, extname, resolve } from "path";
import { Readable } from "stream";
import type { PlayerMediaPayload, PlayerMediaState } from "../schemas";
import {
  MEDIA_MIME_TYPES,
  MEDIA_PROTOCOL,
  PLAYER_FILE_EXTENSIONS,
  resolveMediaMode,
} from "../player";
import {
  extractPgsSubtitleContent,
  extractWebVttContent,
} from "./subtitles";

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

  return {
    filePath: resolvedPath,
    mediaUrl: `${mediaProtocol}://local/media?path=${encodeURIComponent(resolvedPath)}`,
    title: payload.title?.trim() || basename(resolvedPath),
    uploader: payload.uploader?.trim() || null,
    thumbnail: payload.thumbnail ?? null,
    mode: resolveMediaMode(resolvedPath, payload.mode),
    exists,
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
