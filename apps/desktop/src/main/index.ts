import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  type OpenDialogOptions,
  protocol,
  screen,
  shell,
  Tray,
} from "electron";
import { createReadStream, existsSync, statSync } from "fs";
import { stat } from "fs/promises";
import { basename, extname, join, resolve } from "path";
import { Readable } from "stream";
import { Effect, Layer, ManagedRuntime } from "effect";
import type {
  AppSettings,
  DownloadItem,
  DownloadMode,
  DownloadProgressEvent,
  PlayerMediaPayload,
  PlayerMediaState,
  PlayerSubtitleTrack,
  StartDownloadPayload,
  MediaPayload,
  PlayerMediaPlaylist,
} from "@ytd/shared";
import { HistoryService, HistoryServiceLive } from "./history";
import { PlaylistService, PlaylistServiceLive } from "./playlist";
import { SettingsService, SettingsServiceLive } from "./settings";
import {
  loadQueueProgress,
  loadSavedQueue,
  saveQueueProgress,
  saveSavedQueue,
} from "./saved-queue";
import {
  buildSidecarSubtitleTrack,
  discoverSubtitlesForVideo,
  extractWebVttContent,
  extractPgsSubtitleContent,
} from "./subtitles";
import { TrayDownloadsStore } from "./tray-store";
import { YtDlpService, YtDlpServiceLive } from "./ytdlp";

const AppLayer = Layer.mergeAll(
  SettingsServiceLive,
  HistoryServiceLive,
  PlaylistServiceLive,
  YtDlpServiceLive.pipe(Layer.provide(SettingsServiceLive)),
);

const runtime = ManagedRuntime.make(AppLayer);

declare const BUILD_VITE_VERSION: string;

const TRAY_WINDOW_WIDTH = 360;
const TRAY_WINDOW_HEIGHT = 460;
const TRAY_MARGIN = 8;
const MEDIA_PROTOCOL = "ytd-media";
const IS_DEV = !app.isPackaged;
const APP_TITLE = IS_DEV ? "YTD Studio [DEV]" : "YTD Studio";

const AUDIO_EXTENSIONS = new Set([
  ".mp3",
  ".m4a",
  ".aac",
  ".opus",
  ".ogg",
  ".flac",
  ".wav",
]);

const MEDIA_MIME_TYPES: Record<string, string> = {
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

const PLAYER_FILE_EXTENSIONS = new Set(Object.keys(MEDIA_MIME_TYPES));

protocol.registerSchemesAsPrivileged([
  {
    scheme: MEDIA_PROTOCOL,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;
let aboutWindow: BrowserWindow | null = null;
let playerWindow: BrowserWindow | null = null;
let trayWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let closeToTaskbar = false;
let startMinimizedToTray = false;
let launchAtStartup = false;
let pendingOpenSettings = false;
let lastTrayBlurAt = 0;
let lastTrayTooltip = "";
let currentPlayerMedia: PlayerMediaState | null = null;

function getMediaFileFromArgs(args: readonly string[]): string | null {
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

const allowedMediaPaths = new Set<string>();
const allowedSubtitlePaths = new Set<string>();
const subtitleCache = new Map<string, string>();
const trayStore = new TrayDownloadsStore();

function resolveAppIconPath(): string | undefined {
  const candidates = [
    join(__dirname, "../../resources/icon.png"),
    join(__dirname, "../../build/icon.png"),
  ];
  return candidates.find((candidate) => existsSync(candidate));
}

function tintDevIcon(image: Electron.NativeImage): Electron.NativeImage {
  if (!IS_DEV || image.isEmpty()) return image;
  const { width, height } = image.getSize();
  const bitmap = image.toBitmap();
  for (let i = 0; i < bitmap.length; i += 4) {
    const alpha = bitmap[i + 3] / 255;
    const blue = bitmap[i];
    const green = bitmap[i + 1];
    const red = bitmap[i + 2];
    if (red > green * 1.2 && red > blue * 1.2) {
      const shade = red / 255;
      bitmap[i] = Math.round(0xf8 * shade * alpha); // B
      bitmap[i + 1] = Math.round(0xbd * shade * alpha); // G
      bitmap[i + 2] = Math.round(0x38 * shade * alpha); // R
    }
  }
  return nativeImage.createFromBitmap(bitmap, { width, height });
}

function createTrayIcon(): Electron.NativeImage {
  const iconPath = resolveAppIconPath();
  if (!iconPath) {
    return nativeImage.createEmpty();
  }
  const image = tintDevIcon(nativeImage.createFromPath(iconPath));
  if (image.isEmpty()) {
    return image;
  }
  if (process.platform === "darwin") {
    return image.resize({ width: 18, height: 18 });
  }
  if (process.platform === "win32") {
    return image.resize({ width: 32, height: 32 });
  }
  return image.resize({ width: 22, height: 22 });
}

function updateTrayTooltip(): void {
  if (!tray) return;
  const active = trayStore
    .getAll()
    .filter(
      (item) =>
        item.status === "queued" ||
        item.status === "downloading" ||
        item.status === "post-processing",
    );

  const nextTooltip =
    active.length === 0
      ? APP_TITLE
      : active.length === 1
        ? `${APP_TITLE} — Downloading (${Math.round(active[0].progress)}%)`
        : `${APP_TITLE} — ${active.length} downloading`;

  if (nextTooltip !== lastTrayTooltip) {
    lastTrayTooltip = nextTooltip;
    tray.setToolTip(nextTooltip);
  }
}

function broadcastTrayDownloads(): void {
  updateTrayTooltip();
  if (trayWindow && !trayWindow.isDestroyed()) {
    trayWindow.webContents.send("tray:downloads-updated", trayStore.getAll());
  }
}

function broadcastSettingsChanged(settings: AppSettings): void {
  for (const win of [mainWindow, aboutWindow, trayWindow, playerWindow]) {
    if (win && !win.isDestroyed()) {
      win.webContents.send("settings:changed", settings);
    }
  }
}

function hideTrayWindow(): void {
  if (trayWindow && !trayWindow.isDestroyed() && trayWindow.isVisible()) {
    trayWindow.hide();
  }
}

function positionTrayWindow(): void {
  if (!trayWindow || trayWindow.isDestroyed() || !tray) return;

  const trayBounds = tray.getBounds();
  const hasTrayBounds = trayBounds.width > 0 || trayBounds.height > 0;
  const display = hasTrayBounds
    ? screen.getDisplayNearestPoint({
        x: trayBounds.x + Math.round(trayBounds.width / 2),
        y: trayBounds.y + Math.round(trayBounds.height / 2),
      })
    : screen.getPrimaryDisplay();

  const { workArea } = display;
  const minX = workArea.x + TRAY_MARGIN;
  const maxX = workArea.x + workArea.width - TRAY_WINDOW_WIDTH - TRAY_MARGIN;
  const minY = workArea.y + TRAY_MARGIN;
  const maxY = workArea.y + workArea.height - TRAY_WINDOW_HEIGHT - TRAY_MARGIN;

  const clamp = (value: number, min: number, max: number) =>
    Math.min(Math.max(value, min), Math.max(min, max));

  let x = maxX;
  let y = maxY;

  if (hasTrayBounds) {
    if (trayBounds.y >= workArea.y + workArea.height) {
      // Bottom taskbar (typical Windows)
      x = clamp(
        Math.round(trayBounds.x + trayBounds.width / 2 - TRAY_WINDOW_WIDTH / 2),
        minX,
        maxX,
      );
      y = maxY;
    } else if (trayBounds.y + trayBounds.height <= workArea.y) {
      // Top taskbar / menu bar (macOS or top Windows taskbar)
      x = clamp(
        Math.round(trayBounds.x + trayBounds.width / 2 - TRAY_WINDOW_WIDTH / 2),
        minX,
        maxX,
      );
      y = minY;
    } else if (trayBounds.x < workArea.x) {
      // Left taskbar
      x = minX;
      y = clamp(Math.round(trayBounds.y), minY, maxY);
    } else if (trayBounds.x >= workArea.x + workArea.width) {
      // Right taskbar
      x = maxX;
      y = clamp(Math.round(trayBounds.y), minY, maxY);
    } else {
      // Inside workArea (e.g. tray bounds overlap workArea)
      x = clamp(
        Math.round(trayBounds.x + trayBounds.width / 2 - TRAY_WINDOW_WIDTH / 2),
        minX,
        maxX,
      );
      y = trayBounds.y > workArea.y + workArea.height / 2 ? maxY : minY;
    }
  }

  trayWindow.setBounds({
    x,
    y,
    width: TRAY_WINDOW_WIDTH,
    height: TRAY_WINDOW_HEIGHT,
  });
}

function createTrayWindow(): BrowserWindow {
  const iconPath = resolveAppIconPath();

  trayWindow = new BrowserWindow({
    width: TRAY_WINDOW_WIDTH,
    height: TRAY_WINDOW_HEIGHT,
    show: false,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: "#09090b",
    title: `${APP_TITLE} Tray`,
    ...(iconPath
      ? { icon: tintDevIcon(nativeImage.createFromPath(iconPath)) }
      : {}),
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  trayWindow.setMenuBarVisibility(false);

  trayWindow.on("blur", () => {
    lastTrayBlurAt = Date.now();
    hideTrayWindow();
  });

  trayWindow.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      hideTrayWindow();
    }
  });

  trayWindow.on("closed", () => {
    trayWindow = null;
  });

  trayWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: "deny" };
  });

  if (process.env["ELECTRON_RENDERER_URL"]) {
    const trayUrl = new URL(process.env["ELECTRON_RENDERER_URL"]);
    trayUrl.searchParams.set("window", "tray");
    trayWindow.loadURL(trayUrl.toString());
  } else {
    trayWindow.loadFile(join(__dirname, "../renderer/index.html"), {
      query: { window: "tray" },
    });
  }

  return trayWindow;
}

function showTrayWindow(): void {
  const win =
    trayWindow && !trayWindow.isDestroyed() ? trayWindow : createTrayWindow();

  const present = () => {
    if (win.isDestroyed()) return;
    positionTrayWindow();
    win.webContents.send("tray:downloads-updated", trayStore.getAll());
    win.show();
    win.focus();
  };

  if (win.webContents.isLoading()) {
    win.once("ready-to-show", present);
  } else {
    present();
  }
}

function toggleTrayWindow(): void {
  if (trayWindow && !trayWindow.isDestroyed() && trayWindow.isVisible()) {
    hideTrayWindow();
    return;
  }
  if (Date.now() - lastTrayBlurAt < 200) {
    return;
  }
  showTrayWindow();
}

function quitApp(): void {
  if (isQuitting) return;
  isQuitting = true;

  if (trayWindow && !trayWindow.isDestroyed()) {
    trayWindow.destroy();
    trayWindow = null;
  }
  if (aboutWindow && !aboutWindow.isDestroyed()) {
    aboutWindow.destroy();
    aboutWindow = null;
  }
  if (playerWindow && !playerWindow.isDestroyed()) {
    playerWindow.destroy();
    playerWindow = null;
  }
  if (tray) {
    tray.destroy();
    tray = null;
  }

  app.quit();
}

function showMainWindow(openSettings = false): void {
  hideTrayWindow();

  if (!mainWindow || mainWindow.isDestroyed()) {
    if (openSettings) {
      pendingOpenSettings = true;
    }
    createWindow();
    return;
  }

  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();

  if (openSettings) {
    mainWindow.webContents.send("app:open-settings");
  }
}

function buildTrayContextMenu(includePanelItem = false): Menu {
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(includePanelItem
      ? [
          {
            label: "Show Downloads Panel",
            click: () => showTrayWindow(),
          },
          { type: "separator" as const },
        ]
      : []),
    {
      label: "Open Window",
      click: () => showMainWindow(false),
    },
    {
      label: "Settings",
      click: () => showMainWindow(true),
    },
    { type: "separator" },
    {
      label: `Quit ${APP_TITLE}`,
      click: () => quitApp(),
    },
  ];
  return Menu.buildFromTemplate(template);
}

function createTray(): void {
  if (tray) return;
  tray = new Tray(createTrayIcon());
  tray.setToolTip(APP_TITLE);
  lastTrayTooltip = APP_TITLE;

  tray.on("click", () => {
    toggleTrayWindow();
  });

  tray.on("right-click", () => {
    tray?.popUpContextMenu(buildTrayContextMenu(false));
  });

  if (process.platform === "linux") {
    tray.setContextMenu(buildTrayContextMenu(true));
  }
}

function attachWindowStateListeners(win: BrowserWindow): void {
  const emitWindowState = () => {
    if (!win.isDestroyed()) {
      win.webContents.send("window:state-change", {
        isMaximized: win.isMaximized(),
        isFullScreen: win.isFullScreen(),
      });
    }
  };

  win.on("maximize", emitWindowState);
  win.on("unmaximize", emitWindowState);
  win.on("enter-full-screen", emitWindowState);
  win.on("leave-full-screen", emitWindowState);
}

function createWindow(): void {
  const iconPath = resolveAppIconPath();

  mainWindow = new BrowserWindow({
    width: 1080,
    height: 760,
    minWidth: 860,
    minHeight: 620,
    show: false,
    titleBarStyle: "hidden",
    ...(process.platform === "darwin"
      ? { trafficLightPosition: { x: 12, y: 10 } }
      : {}),
    autoHideMenuBar: true,
    backgroundColor: "#09090b",
    title: APP_TITLE,
    ...(iconPath
      ? { icon: tintDevIcon(nativeImage.createFromPath(iconPath)) }
      : {}),
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  attachWindowStateListeners(mainWindow);

  mainWindow.on("ready-to-show", () => {
    mainWindow?.show();
  });

  mainWindow.webContents.on("did-finish-load", () => {
    if (pendingOpenSettings && mainWindow && !mainWindow.isDestroyed()) {
      pendingOpenSettings = false;
      mainWindow.webContents.send("app:open-settings");
    }
  });

  mainWindow.on("close", (event) => {
    if (!isQuitting && closeToTaskbar) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
    if (!isQuitting && process.platform !== "darwin") {
      quitApp();
    }
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: "deny" };
  });

  if (process.env["ELECTRON_RENDERER_URL"]) {
    mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }
}

function createAboutWindow(): void {
  if (aboutWindow && !aboutWindow.isDestroyed()) {
    if (aboutWindow.isMinimized()) {
      aboutWindow.restore();
    }
    aboutWindow.focus();
    return;
  }

  const iconPath = resolveAppIconPath();

  aboutWindow = new BrowserWindow({
    width: 380,
    height: 410,
    resizable: false,
    minimizable: false,
    maximizable: false,
    show: false,
    ...(mainWindow && !mainWindow.isDestroyed() ? { parent: mainWindow } : {}),
    titleBarStyle: "hidden",
    ...(process.platform === "darwin"
      ? { trafficLightPosition: { x: 12, y: 10 } }
      : {}),
    autoHideMenuBar: true,
    backgroundColor: "#09090b",
    title: `About ${APP_TITLE}`,
    ...(iconPath
      ? { icon: tintDevIcon(nativeImage.createFromPath(iconPath)) }
      : {}),
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  aboutWindow.setMenuBarVisibility(false);

  aboutWindow.on("ready-to-show", () => {
    aboutWindow?.show();
  });

  aboutWindow.on("closed", () => {
    aboutWindow = null;
  });

  aboutWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: "deny" };
  });

  if (process.env["ELECTRON_RENDERER_URL"]) {
    const aboutUrl = new URL(process.env["ELECTRON_RENDERER_URL"]);
    aboutUrl.searchParams.set("window", "about");
    aboutWindow.loadURL(aboutUrl.toString());
  } else {
    aboutWindow.loadFile(join(__dirname, "../renderer/index.html"), {
      query: { window: "about" },
    });
  }
}

function resolveMediaMode(
  filePath: string,
  requestedMode?: DownloadMode,
): DownloadMode {
  if (requestedMode) {
    return requestedMode;
  }
  return AUDIO_EXTENSIONS.has(extname(filePath).toLowerCase())
    ? "audio"
    : "video";
}

function buildPlayerMediaState(
  input: string | PlayerMediaPayload,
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
    mediaUrl: `${MEDIA_PROTOCOL}://local/media?path=${encodeURIComponent(resolvedPath)}`,
    title: payload.title?.trim() || basename(resolvedPath),
    uploader: payload.uploader?.trim() || null,
    thumbnail: payload.thumbnail ?? null,
    mode: resolveMediaMode(resolvedPath, payload.mode),
    exists,
  };
}

async function getConfiguredFfmpegBin(): Promise<string> {
  try {
    const settings = await runtime.runPromise(
      Effect.gen(function* () {
        const svc = yield* SettingsService;
        return yield* svc.get;
      }),
    );
    return settings.ffmpegPath.trim() || "ffmpeg";
  } catch {
    return "ffmpeg";
  }
}

function registerMediaProtocol(): void {
  protocol.handle(MEDIA_PROTOCOL, async (request) => {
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
          const ffmpegBin = await getConfiguredFfmpegBin();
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
        const ffmpegBin = await getConfiguredFfmpegBin();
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
  });
}

function createPlayerWindow(media?: string | PlayerMediaPayload): void {
  const nextMedia = media === undefined ? null : buildPlayerMediaState(media);
  if (nextMedia) currentPlayerMedia = nextMedia;

  if (playerWindow && !playerWindow.isDestroyed()) {
    if (nextMedia) {
      playerWindow.setTitle(
        nextMedia.title
          ? `${nextMedia.title} — ${APP_TITLE}`
          : `${APP_TITLE} Player`,
      );
      playerWindow.webContents.send("player:media-changed", nextMedia);
    }
    if (playerWindow.isMinimized()) {
      playerWindow.restore();
    }
    playerWindow.show();
    playerWindow.focus();
    return;
  }

  const iconPath = resolveAppIconPath();

  playerWindow = new BrowserWindow({
    width: 960,
    height: 600,
    minWidth: 520,
    minHeight: 380,
    resizable: true,
    minimizable: true,
    maximizable: true,
    show: false,
    titleBarStyle: "hidden",
    ...(process.platform === "darwin"
      ? { trafficLightPosition: { x: 12, y: 10 } }
      : {}),
    autoHideMenuBar: true,
    backgroundColor: "#09090b",
    title: nextMedia?.title
      ? `${nextMedia.title} — ${APP_TITLE}`
      : `${APP_TITLE} Player`,
    ...(iconPath
      ? { icon: tintDevIcon(nativeImage.createFromPath(iconPath)) }
      : {}),
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  playerWindow.setMenuBarVisibility(false);
  attachWindowStateListeners(playerWindow);

  playerWindow.on("ready-to-show", () => {
    playerWindow?.show();
  });

  playerWindow.on("closed", () => {
    playerWindow = null;
  });

  playerWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: "deny" };
  });

  if (process.env["ELECTRON_RENDERER_URL"]) {
    const playerUrl = new URL(process.env["ELECTRON_RENDERER_URL"]);
    playerUrl.searchParams.set("window", "player");
    playerWindow.loadURL(playerUrl.toString());
  } else {
    playerWindow.loadFile(join(__dirname, "../renderer/index.html"), {
      query: { window: "player" },
    });
  }
}

async function persistHistoryIfMainWindowGone(): Promise<void> {
  if (mainWindow && !mainWindow.isDestroyed()) {
    return;
  }
  await runtime.runPromise(
    Effect.gen(function* () {
      const settingsService = yield* SettingsService;
      const settings = yield* settingsService.get;
      if (!settings.saveDownloadHistory) {
        return;
      }
      const history = yield* HistoryService;
      yield* history.save(trayStore.getFinishedItems());
    }),
  );
}

function handleProgressEvent(progressEvent: DownloadProgressEvent): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("ytdlp:progress", progressEvent);
  }

  const changed = trayStore.applyProgress(progressEvent);
  if (changed) {
    broadcastTrayDownloads();
  }

  if (
    progressEvent.status === "completed" ||
    progressEvent.status === "error" ||
    progressEvent.status === "cancelled"
  ) {
    void persistHistoryIfMainWindowGone();
  }
}

function startDownloadFromMain(
  payload: StartDownloadPayload,
): Promise<boolean> {
  trayStore.upsertStart(payload);
  broadcastTrayDownloads();

  return runtime.runPromise(
    Effect.gen(function* () {
      const ytdlp = yield* YtDlpService;
      return yield* ytdlp.startDownload(
        payload.id,
        payload.url,
        payload.options,
        handleProgressEvent,
      );
    }),
  );
}

function registerIpcHandlers(): void {
  ipcMain.handle("app:get-about-info", () => ({
    name: app.getName(),
    appVersion: app.getVersion(),
    electronVersion: process.versions.electron,
    viteVersion: BUILD_VITE_VERSION,
  }));

  ipcMain.handle("window:get-state", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
    return {
      isMaximized: win?.isMaximized() ?? false,
      isFullScreen: win?.isFullScreen() ?? false,
      platform: process.platform,
    };
  });

  ipcMain.handle("window:minimize", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
    win?.minimize();
  });

  ipcMain.handle("window:toggle-maximize", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
    if (!win) return;
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
  });

  ipcMain.handle("window:close", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
    win?.close();
  });

  ipcMain.handle("tray:get-downloads", () => trayStore.getAll());

  ipcMain.handle("tray:hide", () => {
    hideTrayWindow();
  });

  ipcMain.handle("tray:open-window", () => {
    showMainWindow(false);
  });

  ipcMain.handle("tray:open-settings", () => {
    showMainWindow(true);
  });

  ipcMain.handle("tray:quit-app", () => {
    quitApp();
  });

  ipcMain.handle("menu:action", async (event, action: string) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
    const wc = win?.webContents;

    switch (action) {
      case "about":
        createAboutWindow();
        break;
      case "hide":
        app.hide();
        break;
      case "hideOthers":
        if (process.platform === "darwin") {
          Menu.sendActionToFirstResponder("hideOtherApplications:");
        }
        break;
      case "unhide":
        app.show();
        break;
      case "quit":
        quitApp();
        break;
      case "close":
        win?.close();
        break;
      case "undo":
        wc?.undo();
        break;
      case "redo":
        wc?.redo();
        break;
      case "cut":
        wc?.cut();
        break;
      case "copy":
        wc?.copy();
        break;
      case "paste":
        wc?.paste();
        break;
      case "pasteAndMatchStyle":
        wc?.pasteAndMatchStyle();
        break;
      case "delete":
        wc?.delete();
        break;
      case "selectAll":
        wc?.selectAll();
        break;
      case "reload":
        wc?.reload();
        break;
      case "forceReload":
        wc?.reloadIgnoringCache();
        break;
      case "toggleDevTools":
        wc?.toggleDevTools();
        break;
      case "resetZoom":
        wc?.setZoomLevel(0);
        break;
      case "zoomIn":
        if (wc) wc.setZoomLevel(wc.getZoomLevel() + 0.5);
        break;
      case "zoomOut":
        if (wc) wc.setZoomLevel(wc.getZoomLevel() - 0.5);
        break;
      case "toggleFullScreen":
        if (win) win.setFullScreen(!win.isFullScreen());
        break;
      case "minimize":
        win?.minimize();
        break;
      case "zoom":
        if (win) {
          if (win.isMaximized()) {
            win.unmaximize();
          } else {
            win.maximize();
          }
        }
        break;
      case "front":
        app.focus({ steal: true });
        break;
      case "learnMore":
        await shell.openExternal("https://electronjs.org");
        break;
      case "documentation":
        await shell.openExternal("https://www.electronjs.org/docs/latest");
        break;
      case "communityDiscussions":
        await shell.openExternal("https://www.electronjs.org/community");
        break;
      case "searchIssues":
        await shell.openExternal("https://github.com/electron/electron/issues");
        break;
    }
  });

  ipcMain.handle(
    "player:start",
    (_event, media: string | PlayerMediaPayload) => {
      createPlayerWindow(media);
    },
  );

  ipcMain.handle("player:open", () => {
    createPlayerWindow();
  });

  ipcMain.handle("player:pick-media", async (event): Promise<string | null> => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
    const options: OpenDialogOptions = {
      title: "Open Media File",
      properties: ["openFile"],
      filters: [
        {
          name: "Video and audio",
          extensions: [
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
          ],
        },
        { name: "All files", extensions: ["*"] },
      ],
    };
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);
    return result.canceled ? null : (result.filePaths[0] ?? null);
  });

  ipcMain.handle("player:get-media", () => currentPlayerMedia);

  ipcMain.handle(
    "player:get-subtitles",
    async (_event, filePath: string): Promise<PlayerSubtitleTrack[]> => {
      const resolvedPath = resolve(filePath);
      if (!allowedMediaPaths.has(resolvedPath) || !existsSync(resolvedPath)) {
        return [];
      }
      const ffmpegBin = await getConfiguredFfmpegBin();
      return discoverSubtitlesForVideo(
        resolvedPath,
        ffmpegBin,
        MEDIA_PROTOCOL,
        allowedSubtitlePaths,
      );
    },
  );

  ipcMain.handle(
    "player:get-subtitle-content",
    async (_event, trackId: string): Promise<string | null> => {
      const embeddedMatch = /^embedded:(\d+)$/.exec(trackId);
      const sidecarMatch = /^sidecar:(.+)$/.exec(trackId);
      let filePath: string;
      let streamIndex: number | null = null;

      if (embeddedMatch && currentPlayerMedia) {
        filePath = resolve(currentPlayerMedia.filePath);
        streamIndex = Number(embeddedMatch[1]);
        if (!allowedMediaPaths.has(filePath)) return null;
      } else if (sidecarMatch) {
        filePath = resolve(sidecarMatch[1]);
        if (!allowedSubtitlePaths.has(filePath)) return null;
      } else {
        return null;
      }

      try {
        const ffmpegBin = await getConfiguredFfmpegBin();
        return await extractWebVttContent(
          filePath,
          streamIndex,
          ffmpegBin,
          subtitleCache,
        );
      } catch {
        return null;
      }
    },
  );

  ipcMain.handle(
    "player:pick-subtitle",
    async (event): Promise<PlayerSubtitleTrack | null> => {
      const win = BrowserWindow.fromWebContents(event.sender) ?? playerWindow;
      const dialogOptions: Electron.OpenDialogOptions = {
        title: "Select Subtitle File",
        properties: ["openFile"],
        filters: [
          {
            name: "Subtitles",
            extensions: ["vtt", "srt", "ass", "ssa"],
          },
        ],
      };
      const result = win
        ? await dialog.showOpenDialog(win, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions);
      if (result.canceled || result.filePaths.length === 0) {
        return null;
      }
      const pickedPath = resolve(result.filePaths[0]);
      allowedSubtitlePaths.add(pickedPath);
      return buildSidecarSubtitleTrack(pickedPath, MEDIA_PROTOCOL);
    },
  );

  ipcMain.handle(
    "player:switch-media",
    (_event, media: string | PlayerMediaPayload) => {
      const nextMedia = buildPlayerMediaState(media);
      currentPlayerMedia = nextMedia;
      if (playerWindow && !playerWindow.isDestroyed()) {
        playerWindow.setTitle(
          nextMedia.title
            ? `${nextMedia.title} — ${APP_TITLE}`
            : `${APP_TITLE} Player`,
        );
        playerWindow.webContents.send("player:media-changed", nextMedia);
      }
    },
  );

  ipcMain.handle(
    "player:pick-playlist-media",
    async (event): Promise<MediaPayload[]> => {
      const win = BrowserWindow.fromWebContents(event.sender) ?? playerWindow;
      const options: OpenDialogOptions = {
        title: "Add Media to Playlist",
        properties: ["openFile", "multiSelections"],
        filters: [
          {
            name: "Video and audio",
            extensions: [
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
            ],
          },
          { name: "All files", extensions: ["*"] },
        ],
      };
      const result = win
        ? await dialog.showOpenDialog(win, options)
        : await dialog.showOpenDialog(options);
      if (result.canceled || result.filePaths.length === 0) {
        return [];
      }
      return result.filePaths.map((picked) => {
        const resolvedPath = resolve(picked);
        allowedMediaPaths.add(resolvedPath);
        return {
          filepath: resolvedPath,
          title: basename(resolvedPath),
          mode: resolveMediaMode(resolvedPath),
        };
      });
    },
  );

  ipcMain.handle(
    "player:get-media-playlist",
    async (_event, filePath: string): Promise<PlayerMediaPlaylist | null> => {
      const resolvedPath = resolve(filePath);
      if (!allowedMediaPaths.has(resolvedPath) || !existsSync(resolvedPath)) {
        return null;
      }
      const playlist = await runtime.runPromise(
        Effect.gen(function* () {
          const svc = yield* PlaylistService;
          return yield* svc.getByMedia(resolvedPath);
        }),
      );
      if (playlist) {
        for (const item of playlist.medias) {
          allowedMediaPaths.add(resolve(item.filepath));
        }
      }
      return playlist;
    },
  );

  ipcMain.handle(
    "player:get-playlists",
    async (): Promise<readonly PlayerMediaPlaylist[]> => {
      const playlists = await runtime.runPromise(
        Effect.gen(function* () {
          const svc = yield* PlaylistService;
          return yield* svc.getAll;
        }),
      );
      for (const playlist of playlists) {
        for (const item of playlist.medias) {
          allowedMediaPaths.add(resolve(item.filepath));
        }
      }
      return playlists;
    },
  );

  ipcMain.handle(
    "player:save-media-playlist",
    async (
      _event,
      playlist: PlayerMediaPlaylist,
    ): Promise<PlayerMediaPlaylist> => {
      const saved = await runtime.runPromise(
        Effect.gen(function* () {
          const svc = yield* PlaylistService;
          return yield* svc.save(playlist);
        }),
      );
      for (const item of saved.medias) {
        allowedMediaPaths.add(resolve(item.filepath));
      }
      if (playerWindow && !playerWindow.isDestroyed()) {
        const all = await runtime.runPromise(
          Effect.gen(function* () {
            const svc = yield* PlaylistService;
            return yield* svc.getAll;
          }),
        );
        playerWindow.webContents.send("player:playlists-updated", all);
      }
      return saved;
    },
  );

  ipcMain.handle(
    "player:delete-media-playlist",
    async (_event, id: string): Promise<void> => {
      await runtime.runPromise(
        Effect.gen(function* () {
          const svc = yield* PlaylistService;
          yield* svc.remove(id);
        }),
      );
      if (playerWindow && !playerWindow.isDestroyed()) {
        const all = await runtime.runPromise(
          Effect.gen(function* () {
            const svc = yield* PlaylistService;
            return yield* svc.getAll;
          }),
        );
        playerWindow.webContents.send("player:playlists-updated", all);
      }
    },
  );

  ipcMain.handle("settings:get", () =>
    runtime.runPromise(
      Effect.gen(function* () {
        const settings = yield* SettingsService;
        const loaded = yield* settings.get;
        closeToTaskbar = loaded.closeToTaskbar;
        startMinimizedToTray = loaded.startMinimizedToTray;
        launchAtStartup = loaded.launchAtStartup;
        return loaded;
      }),
    ),
  );

  ipcMain.handle(
    "settings:update",
    async (_event, partial: Partial<AppSettings>) => {
      const updated = await runtime.runPromise(
        Effect.gen(function* () {
          const settings = yield* SettingsService;
          return yield* settings.update(partial);
        }),
      );
      closeToTaskbar = updated.closeToTaskbar;
      startMinimizedToTray = updated.startMinimizedToTray;
      launchAtStartup = updated.launchAtStartup;
      if (process.platform === "win32") {
        app.setLoginItemSettings({ openAtLogin: launchAtStartup });
      }
      broadcastSettingsChanged(updated);
      return updated;
    },
  );

  ipcMain.handle("history:get", () =>
    runtime.runPromise(
      Effect.gen(function* () {
        const settingsService = yield* SettingsService;
        const settings = yield* settingsService.get;
        if (!settings.saveDownloadHistory) {
          return [];
        }
        const history = yield* HistoryService;
        const items = yield* history.get;
        trayStore.initFromHistory(items);
        broadcastTrayDownloads();
        return items;
      }),
    ),
  );

  ipcMain.handle("history:save", (_event, items: DownloadItem[]) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const settingsService = yield* SettingsService;
        const settings = yield* settingsService.get;
        if (!settings.saveDownloadHistory) {
          return;
        }
        const history = yield* HistoryService;
        yield* history.save(items);
      }),
    ),
  );

  ipcMain.handle("history:clear", () =>
    runtime.runPromise(
      Effect.gen(function* () {
        const history = yield* HistoryService;
        yield* history.clear;
      }),
    ),
  );

  ipcMain.handle("saved-queue:get", () => loadSavedQueue());
  ipcMain.handle("saved-queue:save", (_event, items: DownloadItem[]) => {
    saveSavedQueue(items);
    if (trayWindow && !trayWindow.isDestroyed()) {
      trayWindow.webContents.send("saved-queue:updated", items);
    }
  });
  ipcMain.handle("download-queue-progress:get", () => loadQueueProgress());
  ipcMain.handle(
    "download-queue-progress:save",
    (_event, snapshot: Parameters<typeof saveQueueProgress>[0]) =>
      saveQueueProgress(snapshot),
  );

  ipcMain.handle("system:check-binaries", () =>
    runtime.runPromise(
      Effect.gen(function* () {
        const ytdlp = yield* YtDlpService;
        return yield* ytdlp.checkBinaries;
      }),
    ),
  );

  ipcMain.handle("system:select-directory", async () => {
    const result = await dialog.showOpenDialog({
      properties: ["openDirectory", "createDirectory"],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    return result.filePaths[0];
  });

  ipcMain.handle("system:open-path", async (_event, targetPath: string) => {
    await shell.openPath(targetPath);
  });

  ipcMain.handle("system:show-in-folder", (_event, filePath: string) => {
    shell.showItemInFolder(filePath);
  });

  ipcMain.handle("system:read-clipboard", () => {
    return clipboard.readText().trim();
  });

  ipcMain.handle("ytdlp:fetch-metadata", (_event, url: string) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const ytdlp = yield* YtDlpService;
        return yield* ytdlp.fetchMetadata(url);
      }),
    ),
  );

  ipcMain.handle(
    "ytdlp:start-download",
    (_event, payload: StartDownloadPayload) => startDownloadFromMain(payload),
  );

  ipcMain.handle("ytdlp:cancel-download", async (_event, id: string) => {
    const killed = await runtime.runPromise(
      Effect.gen(function* () {
        const ytdlp = yield* YtDlpService;
        return yield* ytdlp.cancelDownload(id);
      }),
    );
    if (trayStore.markCancelled(id)) {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("ytdlp:progress", {
          id,
          status: "cancelled",
          speed: "",
          eta: "",
          logLine: "Cancelled by user.",
        } satisfies DownloadProgressEvent);
      }
      broadcastTrayDownloads();
      void persistHistoryIfMainWindowGone();
    }
    return killed;
  });

  ipcMain.handle("downloads:retry", async (_event, id: string) => {
    const target = trayStore.resetForRetry(id);
    if (!target) return false;
    broadcastTrayDownloads();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("downloads:reset", id);
    }
    return startDownloadFromMain({
      id: target.id,
      url: target.url,
      options: target.options,
      title: target.title,
      thumbnail: target.thumbnail,
      uploader: target.uploader,
      createdAt: target.createdAt,
    });
  });

  ipcMain.handle("downloads:remove", (_event, id: string) => {
    trayStore.remove(id);
    broadcastTrayDownloads();
  });

  ipcMain.handle("downloads:clear-finished", () => {
    trayStore.clearFinished();
    broadcastTrayDownloads();
  });

  ipcMain.handle(
    "downloads:set-hidden",
    (_event, id: string, hidden: boolean) => {
      trayStore.setHidden(id, hidden);
      broadcastTrayDownloads();
    },
  );
}

async function hydrateMainState(): Promise<void> {
  try {
    const { settings, history } = await runtime.runPromise(
      Effect.gen(function* () {
        const settingsService = yield* SettingsService;
        const loadedSettings = yield* settingsService.get;
        if (!loadedSettings.saveDownloadHistory) {
          return {
            settings: loadedSettings,
            history: [] as readonly DownloadItem[],
          };
        }
        const historyService = yield* HistoryService;
        const loadedHistory = yield* historyService.get;
        return { settings: loadedSettings, history: loadedHistory };
      }),
    );
    closeToTaskbar = settings.closeToTaskbar;
    startMinimizedToTray = settings.startMinimizedToTray;
    launchAtStartup = settings.launchAtStartup;
    if (process.platform === "win32") {
      app.setLoginItemSettings({ openAtLogin: launchAtStartup });
    }
    if (history.length > 0) {
      trayStore.initFromHistory(history);
      broadcastTrayDownloads();
    }
  } catch {
    // Fallback to defaults if initial hydration fails
  }
}

app.setName("YTD Studio");
if (!app.isPackaged) {
  app.setPath("userData", join(app.getPath("appData"), "YTD Studio Dev"));
}
if (process.platform === "win32") {
  app.setAppUserModelId("com.ytdstudio.app");
}

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, commandLine) => {
    const mediaPath =
      process.platform === "win32"
        ? getMediaFileFromArgs(commandLine.slice(1))
        : null;
    if (mediaPath) {
      createPlayerWindow(mediaPath);
      return;
    }
    showMainWindow();
  });

  app.whenReady().then(async () => {
    app.setAboutPanelOptions({
      applicationName: APP_TITLE,
      applicationVersion: app.getVersion(),
      version: `Electron ${process.versions.electron} • Vite ${BUILD_VITE_VERSION}`,
      copyright: "Copyright © 2026 YTD Studio",
    });
    registerMediaProtocol();
    registerIpcHandlers();
    await hydrateMainState();
    createTray();
    createTrayWindow();
    if (!startMinimizedToTray) createWindow();

    const startupMediaPath =
      process.platform === "win32"
        ? getMediaFileFromArgs(process.argv.slice(1))
        : null;
    if (startupMediaPath) createPlayerWindow(startupMediaPath);

    app.on("activate", () => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        createWindow();
      } else {
        showMainWindow();
      }
    });
  });
}

app.on("before-quit", () => {
  isQuitting = true;
  if (tray) {
    tray.destroy();
    tray = null;
  }
  void runtime
    .runPromise(
      Effect.gen(function* () {
        const ytdlp = yield* YtDlpService;
        yield* ytdlp.cancelAllDownloads;
      }),
    )
    .finally(() => runtime.dispose());
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    quitApp();
  }
});
