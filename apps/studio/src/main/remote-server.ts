import type { Server, ServerResponse } from "node:http";

import { Context, Effect, Layer } from "effect";
import { randomBytes, timingSafeEqual } from "node:crypto";
import {
  createReadStream,
  existsSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { extname } from "node:path";

import { RemoteServerError } from "@ytd/shared";
import type {
  DownloadItem,
  PlayerSubtitleTrack,
  StartDownloadPayload,
  VideoMetadata,
} from "@ytd/shared";

import { env } from "../../env";

const PORT = env.YTD_REMOTE_PORT;
const TOKEN_BYTES = 24;

function getLanAddress(): string {
  const adapters = networkInterfaces();
  const candidates = Object.entries(adapters)
    .flatMap(([name, entries]) => {
      const address = entries?.find(
        (entry) => entry.family === "IPv4" && !entry.internal,
      )?.address;
      if (!address) return [];
      const normalizedName = name.toLowerCase();
      const virtual =
        /virtual|vmware|virtualbox|hyper-v|default switch|docker|wsl/.test(
          normalizedName,
        );
      const lan =
        address.startsWith("192.168.") ||
        address.startsWith("10.") ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(address);
      return [
        {
          address,
          score:
            (virtual ? 0 : 100) +
            (lan ? 10 : 0) +
            (address.startsWith("192.168.") ? 1 : 0),
        },
      ];
    })
    .sort((left, right) => right.score - left.score);
  return candidates[0]?.address ?? "127.0.0.1";
}

export type RemoteServerHandlers = {
  getDownloads: () => DownloadItem[];
  fetchMetadata: (url: string) => Promise<VideoMetadata>;
  startDownload: (payload: StartDownloadPayload) => Promise<boolean>;
  cancelDownload: (id: string) => Promise<boolean>;
  getSubtitleTracks: (filePath: string) => Promise<PlayerSubtitleTrack[]>;
  getSubtitleContent: (
    filePath: string,
    trackId: string,
  ) => Promise<string | null>;
};

export interface RemoteDevice {
  id: string;
  name: string;
  address: string;
  userAgent: string;
  lastSeenAt: number;
  connected: boolean;
}

function isAuthorized(header: string | undefined, token: string): boolean {
  if (!header?.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(header.slice(7));
  const expected = Buffer.from(token);
  return (
    supplied.length === expected.length && timingSafeEqual(supplied, expected)
  );
}

function sendJson(
  response: ServerResponse,
  status: number,
  value: unknown,
): void {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(value));
}

function mimeType(path: string): string {
  const types: Record<string, string> = {
    ".mp4": "video/mp4",
    ".m4v": "video/mp4",
    ".mkv": "video/x-matroska",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".aac": "audio/aac",
    ".ogg": "audio/ogg",
    ".opus": "audio/ogg",
    ".wav": "audio/wav",
    ".flac": "audio/flac",
  };
  return types[extname(path).toLowerCase()] ?? "application/octet-stream";
}

function serveMedia(
  path: string,
  range: string | undefined,
  response: ServerResponse,
): void {
  if (!existsSync(path))
    return sendJson(response, 404, { error: "Media file not found" });
  const size = statSync(path).size;
  const type = mimeType(path);
  const match = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (match) {
    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Number(match[2]) : size - 1;
    if (start > end || start >= size || end >= size) {
      response.writeHead(416, { "content-range": `bytes */${size}` });
      response.end();
      return;
    }
    response.writeHead(206, {
      "accept-ranges": "bytes",
      "content-range": `bytes ${start}-${end}/${size}`,
      "content-length": end - start + 1,
      "content-type": type,
    });
    createReadStream(path, { start, end }).pipe(response);
    return;
  }
  response.writeHead(200, {
    "accept-ranges": "bytes",
    "content-length": size,
    "content-type": type,
  });
  createReadStream(path).pipe(response);
}

export function startRemoteServer(
  handlers: RemoteServerHandlers,
  tokenPath: string,
  useNextPortOnConflict: boolean,
): Promise<{
  server: Server;
  token: string;
  host: string;
  port: number;
  getConnectedDevices: () => RemoteDevice[];
  revokeDevice: (id: string) => boolean;
  revokeAllDevices: () => void;
}> {
  const host = getLanAddress();
  let token = randomBytes(TOKEN_BYTES).toString("hex");
  try {
    const saved = JSON.parse(readFileSync(tokenPath, "utf8")) as {
      token?: unknown;
    };
    if (typeof saved.token === "string" && /^[a-f0-9]{48}$/.test(saved.token))
      token = saved.token;
  } catch {
    // First launch creates a new pairing token.
  }
  const devices = new Map<string, Omit<RemoteDevice, "connected">>();
  const revokedDevices = new Set<string>();
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname === "/api/health" && request.method === "GET") {
      return sendJson(response, 200, {
        name: "YTD Studio Remote API",
        version: 1,
      });
    }
    if (!isAuthorized(request.headers.authorization, token)) {
      return sendJson(response, 401, { error: "Bearer token required" });
    }
    const address =
      request.socket.remoteAddress?.replace(/^::ffff:/, "") ??
      "Unknown address";
    const userAgentHeader = request.headers["user-agent"];
    const userAgent = Array.isArray(userAgentHeader)
      ? (userAgentHeader[0] ?? "Unknown client")
      : (userAgentHeader ?? "Unknown client");
    const deviceIdHeader = request.headers["x-ytd-device-id"];
    const id =
      (Array.isArray(deviceIdHeader)
        ? deviceIdHeader[0]
        : deviceIdHeader
      )?.slice(0, 128) || `${address}:${userAgent}`;
    if (revokedDevices.has(id)) {
      return sendJson(response, 403, {
        error:
          "This device has been revoked. Scan the current pairing code to reconnect.",
      });
    }
    const deviceNameHeader = request.headers["x-ytd-device-name"];
    const name =
      (Array.isArray(deviceNameHeader) ? deviceNameHeader[0] : deviceNameHeader)
        ?.replace(/[\r\n]/g, " ")
        .slice(0, 80) || "Remote device";
    devices.set(id, { id, name, address, userAgent, lastSeenAt: Date.now() });
    while (devices.size > 32) {
      const oldestId = [...devices.values()].sort(
        (left, right) => left.lastSeenAt - right.lastSeenAt,
      )[0]?.id;
      if (!oldestId) break;
      devices.delete(oldestId);
    }
    try {
      if (url.pathname === "/api/metadata" && request.method === "GET") {
        const targetUrl = url.searchParams.get("url")?.trim() ?? "";
        if (!/^https?:\/\//i.test(targetUrl)) {
          return sendJson(response, 400, {
            error: "Expected an http(s) url query parameter",
          });
        }
        const metadata = await handlers.fetchMetadata(targetUrl);
        return sendJson(response, 200, metadata);
      }
      if (url.pathname === "/api/downloads" && request.method === "GET") {
        const downloads = handlers
          .getDownloads()
          .map(
            ({
              id,
              title,
              thumbnail,
              status,
              progress,
              speed,
              eta,
              error,
              filePath,
            }) => ({
              id,
              title,
              thumbnail,
              status,
              progress,
              speed,
              eta,
              error,
              mediaUrl:
                status === "completed" && filePath
                  ? `/api/media/${encodeURIComponent(id)}`
                  : null,
            }),
          );
        return sendJson(response, 200, downloads);
      }
      if (url.pathname === "/api/downloads" && request.method === "POST") {
        const chunks: Buffer[] = [];
        let total = 0;
        for await (const chunk of request) {
          total += Buffer.byteLength(chunk);
          if (total > 64 * 1024)
            return sendJson(response, 413, { error: "Request body too large" });
          chunks.push(Buffer.from(chunk));
        }
        const payload = JSON.parse(
          Buffer.concat(chunks).toString("utf8"),
        ) as StartDownloadPayload;
        if (
          !payload?.id ||
          !payload.url ||
          !payload.options ||
          !/^https?:\/\//i.test(payload.url)
        ) {
          return sendJson(response, 400, {
            error: "Expected id, http(s) url, and download options",
          });
        }
        if (!payload.title || !payload.thumbnail) {
          try {
            const metadata = await handlers.fetchMetadata(payload.url);
            payload.title = payload.title || metadata.title;
            payload.thumbnail = payload.thumbnail ?? metadata.thumbnail;
            payload.uploader = payload.uploader || metadata.uploader;
          } catch {
            // Fall back to starting the download without metadata if fetching fails.
          }
        }
        const started = await handlers.startDownload(payload);
        return sendJson(response, started ? 202 : 409, { started });
      }
      const cancelMatch = url.pathname.match(
        /^\/api\/downloads\/([^/]+)\/cancel$/,
      );
      if (cancelMatch && request.method === "POST") {
        return sendJson(response, 200, {
          cancelled: await handlers.cancelDownload(
            decodeURIComponent(cancelMatch[1] ?? ""),
          ),
        });
      }
      const mediaMatch = url.pathname.match(/^\/api\/media\/([^/]+)$/);
      if (mediaMatch && request.method === "GET") {
        const item = handlers
          .getDownloads()
          .find(
            (entry) => entry.id === decodeURIComponent(mediaMatch[1] ?? ""),
          );
        if (!item?.filePath || item.status !== "completed")
          return sendJson(response, 404, {
            error: "Completed media not found",
          });
        return serveMedia(item.filePath, request.headers.range, response);
      }
      const subtitleTracksMatch = url.pathname.match(
        /^\/api\/media\/([^/]+)\/subtitles$/,
      );
      if (subtitleTracksMatch && request.method === "GET") {
        const item = handlers
          .getDownloads()
          .find(
            (entry) =>
              entry.id === decodeURIComponent(subtitleTracksMatch[1] ?? ""),
          );
        if (!item?.filePath || item.status !== "completed")
          return sendJson(response, 404, {
            error: "Completed media not found",
          });
        return sendJson(response, 200, {
          tracks: await handlers.getSubtitleTracks(item.filePath),
        });
      }
      const subtitleContentMatch = url.pathname.match(
        /^\/api\/media\/([^/]+)\/subtitles\/([^/]+)$/,
      );
      if (subtitleContentMatch && request.method === "GET") {
        const item = handlers
          .getDownloads()
          .find(
            (entry) =>
              entry.id === decodeURIComponent(subtitleContentMatch[1] ?? ""),
          );
        if (!item?.filePath || item.status !== "completed")
          return sendJson(response, 404, {
            error: "Completed media not found",
          });
        const content = await handlers.getSubtitleContent(
          item.filePath,
          decodeURIComponent(subtitleContentMatch[2] ?? ""),
        );
        if (content === null)
          return sendJson(response, 404, { error: "Subtitle track not found" });
        response.writeHead(200, {
          "content-type": "text/vtt; charset=utf-8",
          "cache-control": "no-store",
        });
        return response.end(content);
      }
      return sendJson(response, 404, { error: "Route not found" });
    } catch (error) {
      return sendJson(response, 400, {
        error: error instanceof Error ? error.message : "Invalid request",
      });
    }
  });
  type StartedRemoteServer = {
    server: Server;
    token: string;
    host: string;
    port: number;
    getConnectedDevices: () => RemoteDevice[];
    revokeDevice: (id: string) => boolean;
    revokeAllDevices: () => void;
  };
  return new Promise<StartedRemoteServer>((resolve, reject) => {
    const listen = (port: number) => {
      const onError = (cause: NodeJS.ErrnoException) => {
        server.off("listening", onListening);
        if (useNextPortOnConflict && cause.code === "EADDRINUSE") {
          listen(port + 1);
          return;
        }
        reject(
          new RemoteServerError({
            message: `Could not start the remote server on port ${port}.`,
            cause,
          }),
        );
      };
      const onListening = () => {
        server.off("error", onError);
        const address = server.address();
        const activePort =
          typeof address === "object" && address ? address.port : port;
        try {
          writeFileSync(
            tokenPath,
            `${JSON.stringify({ host, port: activePort, token }, null, 2)}\n`,
            { mode: 0o600 },
          );
        } catch (cause) {
          server.close();
          reject(
            new RemoteServerError({
              message: "Could not save remote server pairing information.",
              cause,
            }),
          );
          return;
        }
        resolve({
          server,
          token,
          host,
          port: activePort,
          revokeDevice: (id) => {
            if (!devices.has(id)) return false;
            devices.delete(id);
            revokedDevices.add(id);
            return true;
          },
          revokeAllDevices: () => {
            for (const id of devices.keys()) revokedDevices.add(id);
            devices.clear();
            token = randomBytes(TOKEN_BYTES).toString("hex");
            writeFileSync(
              tokenPath,
              `${JSON.stringify({ host, port: activePort, token }, null, 2)}\n`,
              { mode: 0o600 },
            );
          },
          getConnectedDevices: () => {
            const now = Date.now();
            return [...devices.values()]
              .sort((left, right) => right.lastSeenAt - left.lastSeenAt)
              .map((device) => ({
                ...device,
                connected: now - device.lastSeenAt < 15_000,
              }));
          },
        });
      };
      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(port, "0.0.0.0");
    };
    listen(PORT);
  });
}

export type StartedRemoteServer = Awaited<ReturnType<typeof startRemoteServer>>;

export class RemoteServerService extends Context.Service<
  RemoteServerService,
  {
    readonly start: (
      handlers: RemoteServerHandlers,
      tokenPath: string,
      useNextPortOnConflict: boolean,
    ) => Effect.Effect<StartedRemoteServer, RemoteServerError>;
  }
>()("RemoteServerService") {}

export const RemoteServerServiceLive = Layer.succeed(RemoteServerService, {
  start: (handlers, tokenPath, useNextPortOnConflict) =>
    Effect.tryPromise({
      try: () => startRemoteServer(handlers, tokenPath, useNextPortOnConflict),
      catch: (cause) =>
        cause instanceof RemoteServerError
          ? cause
          : new RemoteServerError({
              message: "Could not start the remote server.",
              cause,
            }),
    }),
});
