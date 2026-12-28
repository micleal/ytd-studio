import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { env as processEnv } from "node:process";

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

interface PairingConfig {
  host: string;
  port: number;
  token: string;
}

interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

const SERVER_INFO = {
  name: "ytd-studio",
  version: "0.1.0",
};

const PROTOCOL_VERSION = "2024-11-05";

const TOOLS: McpTool[] = [
  {
    name: "studio_status",
    description:
      "Check whether the YTD Studio remote API is reachable and return its status.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "fetch_metadata",
    description: "Fetch metadata for a media URL using YTD Studio (yt-dlp).",
    inputSchema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "The http(s) media URL to inspect.",
        },
      },
      required: ["url"],
      additionalProperties: false,
    },
  },
  {
    name: "list_downloads",
    description:
      "List current and completed downloads tracked by YTD Studio.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "start_download",
    description: "Start a new download in YTD Studio for an http(s) URL.",
    inputSchema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "The http(s) URL to download.",
        },
        id: {
          type: "string",
          description: "Optional download ID. A UUID is generated if omitted.",
        },
        title: {
          type: "string",
          description: "Optional display title.",
        },
        mode: {
          type: "string",
          enum: ["video", "audio"],
          description: "Download mode (defaults to 'video').",
        },
        options: {
          type: "object",
          description:
            "Optional download options passed through to YTD Studio's remote API.",
          additionalProperties: true,
        },
      },
      required: ["url"],
      additionalProperties: false,
    },
  },
  {
    name: "cancel_download",
    description: "Cancel an active download in YTD Studio by its ID.",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "string",
          description: "The download ID to cancel.",
        },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "list_subtitles",
    description: "List available subtitle tracks for a completed download.",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "string",
          description: "The completed download ID.",
        },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "get_subtitle_content",
    description:
      "Fetch WebVTT subtitle content for a track of a completed download.",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "string",
          description: "The completed download ID.",
        },
        trackId: {
          type: "string",
          description: "The subtitle track ID returned by list_subtitles.",
        },
      },
      required: ["id", "trackId"],
      additionalProperties: false,
    },
  },
];

function getCandidatePairingPaths(): string[] {
  const override = processEnv.YTD_STUDIO_PAIRING_FILE?.trim();
  if (override) return [override];

  const appNames = [
    "YTD Studio Dev",
    "YTD Studio (Beta)",
    "YTD Studio",
    "@ytd/studio",
  ];
  if (process.platform === "win32") {
    const appData = processEnv.APPDATA ?? join(homedir(), "AppData", "Roaming");
    return appNames.map((name) => join(appData, name, "remote-control.json"));
  }
  if (process.platform === "darwin") {
    const support = join(homedir(), "Library", "Application Support");
    return appNames.map((name) => join(support, name, "remote-control.json"));
  }
  const configHome = processEnv.XDG_CONFIG_HOME ?? join(homedir(), ".config");
  return appNames.map((name) => join(configHome, name, "remote-control.json"));
}

function loadPairingConfig(): { baseUrl: string; token: string } {
  const envUrl = processEnv.YTD_STUDIO_URL?.trim();
  const envToken = processEnv.YTD_STUDIO_TOKEN?.trim();
  if (envUrl && envToken) {
    return { baseUrl: envUrl.replace(/\/+$/, ""), token: envToken };
  }

  const candidates = getCandidatePairingPaths()
    .filter((filePath) => existsSync(filePath))
    .sort((left, right) => {
      try {
        return statSync(right).mtimeMs - statSync(left).mtimeMs;
      } catch {
        return 0;
      }
    });

  for (const filePath of candidates) {
    try {
      const raw = JSON.parse(readFileSync(filePath, "utf8")) as Partial<PairingConfig>;
      if (
        typeof raw.host === "string" &&
        typeof raw.port === "number" &&
        typeof raw.token === "string"
      ) {
        return {
          baseUrl: (envUrl ?? `http://127.0.0.1:${raw.port}`).replace(/\/+$/, ""),
          token: envToken ?? raw.token,
        };
      }
    } catch {
      // Try next candidate path.
    }
  }

  throw new Error(
    "Could not find YTD Studio remote-control.json. Start YTD Studio, or set YTD_STUDIO_URL and YTD_STUDIO_TOKEN.",
  );
}

async function studioFetch(
  path: string,
  options: RequestInit & { auth?: boolean } = {},
): Promise<Response> {
  const { auth = true, headers, ...init } = options;
  const reqHeaders = new Headers(headers);
  reqHeaders.set("x-ytd-device-id", "ytd-studio-mcp");
  reqHeaders.set("x-ytd-device-name", "YTD Studio MCP");

  let baseUrl: string;
  if (auth) {
    const config = loadPairingConfig();
    baseUrl = config.baseUrl;
    reqHeaders.set("authorization", `Bearer ${config.token}`);
  } else {
    const envUrl = processEnv.YTD_STUDIO_URL?.trim();
    if (envUrl) {
      baseUrl = envUrl.replace(/\/+$/, "");
    } else {
      const config = loadPairingConfig();
      baseUrl = config.baseUrl;
    }
  }

  return fetch(`${baseUrl}${path}`, { ...init, headers: reqHeaders });
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function requireString(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Expected non-empty string argument '${key}'.`);
  }
  return value.trim();
}

async function readJsonResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!response.ok) {
    throw new Error(
      `YTD Studio returned HTTP ${response.status}: ${text || response.statusText}`,
    );
  }
  return text ? (JSON.parse(text) as unknown) : null;
}

async function callTool(
  name: string,
  rawArgs: unknown,
): Promise<{ content: Array<{ type: "text"; text: string }>; isError?: boolean }> {
  const args = asRecord(rawArgs);

  try {
    let result: unknown;
    switch (name) {
      case "studio_status": {
        const response = await studioFetch("/api/health", { auth: false });
        result = await readJsonResponse(response);
        break;
      }
      case "fetch_metadata": {
        const url = requireString(args, "url");
        const response = await studioFetch(
          `/api/metadata?url=${encodeURIComponent(url)}`,
        );
        result = await readJsonResponse(response);
        break;
      }
      case "list_downloads": {
        const response = await studioFetch("/api/downloads");
        result = await readJsonResponse(response);
        break;
      }
      case "start_download": {
        const url = requireString(args, "url");
        const id =
          typeof args.id === "string" && args.id.trim()
            ? args.id.trim()
            : randomUUID();
        const mode = args.mode === "audio" ? "audio" : "video";
        const extraOptions = asRecord(args.options);
        const payload: Record<string, unknown> = {
          id,
          url,
          options: { mode, ...extraOptions },
        };
        if (typeof args.title === "string" && args.title.trim()) {
          payload.title = args.title.trim();
        }
        const response = await studioFetch("/api/downloads", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        result = { id, ...(asRecord(await readJsonResponse(response))) };
        break;
      }
      case "cancel_download": {
        const id = requireString(args, "id");
        const response = await studioFetch(
          `/api/downloads/${encodeURIComponent(id)}/cancel`,
          { method: "POST" },
        );
        result = await readJsonResponse(response);
        break;
      }
      case "list_subtitles": {
        const id = requireString(args, "id");
        const response = await studioFetch(
          `/api/media/${encodeURIComponent(id)}/subtitles`,
        );
        result = await readJsonResponse(response);
        break;
      }
      case "get_subtitle_content": {
        const id = requireString(args, "id");
        const trackId = requireString(args, "trackId");
        const response = await studioFetch(
          `/api/media/${encodeURIComponent(id)}/subtitles/${encodeURIComponent(trackId)}`,
        );
        const text = await response.text();
        if (!response.ok) {
          throw new Error(
            `YTD Studio returned HTTP ${response.status}: ${text || response.statusText}`,
          );
        }
        return { content: [{ type: "text", text }] };
      }
      default:
        return {
          isError: true,
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
        };
    }

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  } catch (error) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: error instanceof Error ? error.message : String(error),
        },
      ],
    };
  }
}

function send(message: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function sendResult(id: string | number | null, result: unknown): void {
  send({ jsonrpc: "2.0", id, result });
}

function sendError(
  id: string | number | null,
  code: number,
  message: string,
): void {
  send({ jsonrpc: "2.0", id, error: { code, message } });
}

async function handleRequest(request: JsonRpcRequest): Promise<void> {
  const id = request.id ?? null;
  if (request.id === undefined) {
    return;
  }

  switch (request.method) {
    case "initialize":
      sendResult(id, {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      });
      return;
    case "ping":
      sendResult(id, {});
      return;
    case "tools/list":
      sendResult(id, { tools: TOOLS });
      return;
    case "tools/call": {
      const params = asRecord(request.params);
      const name = typeof params.name === "string" ? params.name : "";
      if (!name) {
        sendError(id, -32602, "Missing tool name.");
        return;
      }
      const result = await callTool(name, params.arguments);
      sendResult(id, result);
      return;
    }
    default:
      sendError(id, -32601, `Method not found: ${request.method}`);
  }
}

const readline = createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

readline.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed: JsonRpcRequest;
  try {
    parsed = JSON.parse(trimmed) as JsonRpcRequest;
  } catch {
    sendError(null, -32700, "Parse error");
    return;
  }
  void handleRequest(parsed);
});
