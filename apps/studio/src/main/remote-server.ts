import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { extname } from "node:path";
import { networkInterfaces } from "node:os";
import type { Server } from "node:http";
import type { DownloadItem, StartDownloadPayload } from "@ytd/shared";

const PORT = Number(process.env.YTD_REMOTE_PORT ?? 47831);
const TOKEN_BYTES = 24;

function getLanAddress(): string {
  const adapters = networkInterfaces();
  const candidates = Object.entries(adapters)
    .flatMap(([name, entries]) => {
      const address = entries?.find((entry) => entry.family === "IPv4" && !entry.internal)?.address;
      if (!address) return [];
      const normalizedName = name.toLowerCase();
      const virtual = /virtual|vmware|virtualbox|hyper-v|default switch|docker|wsl/.test(
        normalizedName,
      );
      const lan =
        address.startsWith("192.168.") ||
        address.startsWith("10.") ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(address);
      return [
        {
          address,
          score: (virtual ? 0 : 100) + (lan ? 10 : 0) + (address.startsWith("192.168.") ? 1 : 0),
        },
      ];
    })
    .sort((left, right) => right.score - left.score);
  return candidates[0]?.address ?? "127.0.0.1";
}

export type RemoteServerHandlers = {
  getDownloads: () => DownloadItem[];
  startDownload: (payload: StartDownloadPayload) => Promise<boolean>;
  cancelDownload: (id: string) => Promise<boolean>;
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
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function sendJson(
  response: import("node:http").ServerResponse,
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
  response: import("node:http").ServerResponse,
): void {
  if (!existsSync(path)) return sendJson(response, 404, { error: "Media file not found" });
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
): {
  server: Server;
  token: string;
  host: string;
  port: number;
  getConnectedDevices: () => RemoteDevice[];
} {
  const host = getLanAddress();
  let token = randomBytes(TOKEN_BYTES).toString("hex");
  try {
    const saved = JSON.parse(readFileSync(tokenPath, "utf8")) as { token?: unknown };
    if (typeof saved.token === "string" && /^[a-f0-9]{48}$/.test(saved.token)) token = saved.token;
  } catch {
    // First launch creates a new pairing token.
  }
  writeFileSync(tokenPath, `${JSON.stringify({ host, port: PORT, token }, null, 2)}\n`, {
    mode: 0o600,
  });
  const devices = new Map<string, Omit<RemoteDevice, "connected">>();
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname === "/api/health" && request.method === "GET") {
      return sendJson(response, 200, { name: "YTD Studio Remote API", version: 1 });
    }
    if (!isAuthorized(request.headers.authorization, token)) {
      return sendJson(response, 401, { error: "Bearer token required" });
    }
    const address = request.socket.remoteAddress?.replace(/^::ffff:/, "") ?? "Unknown address";
    const userAgentHeader = request.headers["user-agent"];
    const userAgent = Array.isArray(userAgentHeader)
      ? (userAgentHeader[0] ?? "Unknown client")
      : (userAgentHeader ?? "Unknown client");
    const deviceIdHeader = request.headers["x-ytd-device-id"];
    const id =
      (Array.isArray(deviceIdHeader) ? deviceIdHeader[0] : deviceIdHeader)?.slice(0, 128) ||
      `${address}:${userAgent}`;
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
      if (url.pathname === "/api/downloads" && request.method === "GET") {
        const downloads = handlers
          .getDownloads()
          .map(({ id, title, thumbnail, status, progress, speed, eta, error, filePath }) => ({
            id,
            title,
            thumbnail,
            status,
            progress,
            speed,
            eta,
            error,
            mediaUrl:
              status === "completed" && filePath ? `/api/media/${encodeURIComponent(id)}` : null,
          }));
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
        const payload = JSON.parse(Buffer.concat(chunks).toString("utf8")) as StartDownloadPayload;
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
        const started = await handlers.startDownload(payload);
        return sendJson(response, started ? 202 : 409, { started });
      }
      const cancelMatch = url.pathname.match(/^\/api\/downloads\/([^/]+)\/cancel$/);
      if (cancelMatch && request.method === "POST") {
        return sendJson(response, 200, {
          cancelled: await handlers.cancelDownload(decodeURIComponent(cancelMatch[1] ?? "")),
        });
      }
      const mediaMatch = url.pathname.match(/^\/api\/media\/([^/]+)$/);
      if (mediaMatch && request.method === "GET") {
        const item = handlers
          .getDownloads()
          .find((entry) => entry.id === decodeURIComponent(mediaMatch[1] ?? ""));
        if (!item?.filePath || item.status !== "completed")
          return sendJson(response, 404, { error: "Completed media not found" });
        return serveMedia(item.filePath, request.headers.range, response);
      }
      return sendJson(response, 404, { error: "Route not found" });
    } catch (error) {
      return sendJson(response, 400, {
        error: error instanceof Error ? error.message : "Invalid request",
      });
    }
  });
  server.listen(PORT, "0.0.0.0");
  return {
    server,
    token,
    host,
    port: PORT,
    getConnectedDevices: () => {
      const now = Date.now();
      return [...devices.values()]
        .sort((left, right) => right.lastSeenAt - left.lastSeenAt)
        .map((device) => ({ ...device, connected: now - device.lastSeenAt < 15_000 }));
    },
  };
}
