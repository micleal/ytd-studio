import type { OpenDialogOptions } from "electron";

import { Effect, Layer, ManagedRuntime } from "effect";
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  protocol,
  screen,
  shell,
  Tray,
} from "electron";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import path, { basename, join, resolve } from "path";

import {
  MEDIA_PROTOCOL,
  PLAYER_MEDIA_DIALOG_EXTENSIONS,
  RemoteServerError,
  SUBTITLE_DIALOG_EXTENSIONS,
  resolveMediaMode,
} from "@ytd/shared";
import type {
  AppSettings,
  DeleteFrom,
  DownloadItem,
  DownloadProgressEvent,
  MediaPayload,
  PlayerMediaPayload,
  PlayerMediaPlaylist,
  PlayerMediaState,
  PlayerSubtitleTrack,
  StartDownloadPayload,
  TaskbarPlaybackState,
  TaskbarProgressMode,
  UpdateState,
} from "@ytd/shared";
import {
  MediaLibraryService,
  PlaylistService,
  buildPlayerMediaState as buildSharedPlayerMediaState,
  buildSidecarSubtitleTrack,
  createMediaProtocolHandler,
  discoverSubtitlesForVideo,
  extractWebVttContent,
  getMediaFileFromArgs,
  makeMediaLibraryServiceLive,
  makePlaylistServiceLive,
  normalizeMediaPath,
  readEmbeddedMediaMetadata,
  resolvePlayerMediaState as resolveSharedPlayerMediaState,
} from "@ytd/shared/node";
import {
  metadataEditorTitle,
  readEditableMetadata,
  saveEditableMetadata,
} from "@ytd/shared/node";

import type { QueueProgressSnapshot } from "./saved-queue";

import { env } from "../../env";
import { BrowserCookiesServiceLive } from "./browserCookies";
import { HistoryService, HistoryServiceLive } from "./history";
import { LyricsServiceLive, readLyricsForAudio } from "./lyrics";
import { RemoteServerServiceLive, startRemoteServer } from "./remote-server";
import { SavedQueueService, SavedQueueServiceLive } from "./saved-queue";
import {
  getDefaultSettings,
  readStartupGraphicsSettings,
  SettingsService,
  SettingsServiceLive,
} from "./settings";
import { applyPlayerThumbarButtons } from "./thumbar";
import { makeTrayStoreServiceLive, TrayDownloadsStore } from "./tray-store";
import {
  checkForUpdates,
  disposeAutoUpdater,
  downloadUpdate,
  getUpdateState,
  inferUpdateChannel,
  initAutoUpdater,
  quitAndInstallUpdate,
  setUpdateChannel,
} from "./updater";
import { YtDlpService, YtDlpServiceLive } from "./ytdlp";

const PlaylistServiceLive = makePlaylistServiceLive(() =>
  join(app.getPath("userData"), "playlists"),
);

const MediaLibraryServiceLive = makeMediaLibraryServiceLive({
  getDefaultFolders: () => [
    app.getPath("videos"),
    app.getPath("music"),
    app.getPath("pictures"),
    app.getPath("downloads"),
  ],
  getConfigFile: () => join(app.getPath("userData"), "media-folders.json"),
});

const AppLayer = Layer.mergeAll(
  SettingsServiceLive,
  HistoryServiceLive,
  SavedQueueServiceLive,
  BrowserCookiesServiceLive,
  LyricsServiceLive,
  RemoteServerServiceLive,
  makeTrayStoreServiceLive(),
  PlaylistServiceLive,
  MediaLibraryServiceLive,
  YtDlpServiceLive.pipe(Layer.provide(SettingsServiceLive)),
);

const runtime = ManagedRuntime.make(AppLayer);

declare const BUILD_VITE_VERSION: string;

const TRAY_WINDOW_WIDTH = 360;
const TRAY_WINDOW_HEIGHT = 460;
const TRAY_MARGIN = 8;
const IS_DEV = !app.isPackaged;
const APP_TITLE = IS_DEV ? "YTD Studio [DEV]" : "YTD Studio";
const STUDIO_APP_ID = IS_DEV ? "com.ytdstudio.app.dev" : "com.ytdstudio.app";
const PLAYER_APP_ID = IS_DEV ? "com.ytdplayer.app.dev" : "com.ytdplayer.app";
const PLAYER_MODE_FLAG = "--player";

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
let settingsWindow: BrowserWindow | null = null;
let metadataWindow: BrowserWindow | null = null;
let metadataFilePath: string | null = null;
interface PlayerWindowState {
  currentMedia: PlayerMediaState | null;
  pendingMediaResolution: Promise<PlayerMediaState> | null;
  mediaResolutionSeq: number;
  playbackState: TaskbarPlaybackState;
}

const playerWindows = new Map<BrowserWindow, PlayerWindowState>();
let trayWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let closeToTaskbar = false;
let startMinimizedToTray = false;
let launchAtStartup = false;
let pendingOpenSettings = false;
let lastTrayBlurAt = 0;
let lastTrayTooltip = "";
let lastMainProgressKey = "";
let remoteServer: Awaited<ReturnType<typeof startRemoteServer>> | null = null;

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

function buildSinglePngIco(png: Buffer): Buffer {
  const header = Buffer.alloc(22);
  // ICONDIR: reserved (0), type (1 = ICO), count (1)
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  // ICONDIRENTRY: 256x256 is encoded as 0x00, 0x00
  header.writeUInt8(0, 6);
  header.writeUInt8(0, 7);
  header.writeUInt8(0, 8);
  header.writeUInt8(0, 9);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18);
  return Buffer.concat([header, png]);
}

function getDevIconIcoPath(
  fileName: string,
  pngPath: string | undefined,
): string | undefined {
  if (!IS_DEV || !pngPath) return undefined;
  try {
    const dir = app.getPath("userData");
    const target = join(dir, fileName);
    const tinted = tintDevIcon(nativeImage.createFromPath(pngPath));
    if (tinted.isEmpty()) return undefined;
    const png = tinted.resize({ width: 256, height: 256 }).toPNG();
    mkdirSync(dir, { recursive: true });
    writeFileSync(target, buildSinglePngIco(png));
    return target;
  } catch {
    return undefined;
  }
}

function resolveAppIconIcoPath(): string | undefined {
  const devIco = getDevIconIcoPath("studio-dev.ico", resolveAppIconPath());
  if (devIco) return devIco;
  const candidates = [
    join(__dirname, "../../build/icon.ico"),
    join(process.resourcesPath, "icon.ico"),
  ];
  return candidates.find((candidate) => existsSync(candidate));
}

function resolvePlayerIconPath(): string | undefined {
  const candidates = [
    join(process.resourcesPath, "player.png"),
    join(__dirname, "../../resources/player.png"),
    join(__dirname, "../../../player/resources/icon.png"),
    join(__dirname, "../../resources/icon.png"),
    join(__dirname, "../../build/icon.png"),
  ];
  return candidates.find((candidate) => existsSync(candidate));
}

function resolvePlayerIconIcoPath(): string | undefined {
  const devIco = getDevIconIcoPath("player-dev.ico", resolvePlayerIconPath());
  if (devIco) return devIco;
  const candidates = [
    join(process.resourcesPath, "player.ico"),
    join(__dirname, "../../build/player.ico"),
    join(__dirname, "../../../player/build/icon.ico"),
  ];
  return candidates.find((candidate) => existsSync(candidate));
}

function tintDevIcon(image: Electron.NativeImage): Electron.NativeImage {
  if (!IS_DEV || image.isEmpty()) return image;
  const { width, height } = image.getSize();
  const bitmap = image.toBitmap();

  for (let i = 0; i + 3 < bitmap.length; i += 4) {
    const blue = bitmap[i];
    const green = bitmap[i + 1];
    const red = bitmap[i + 2];
    const alphaByte = bitmap[i + 3];

    if (
      blue === undefined ||
      green === undefined ||
      red === undefined ||
      alphaByte === undefined
    ) {
      continue;
    }

    if (red > green * 1.2 && red > blue * 1.2) {
      const alpha = alphaByte / 255;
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

  const serverStatus = remoteServer ? "Server online" : "Server offline";
  const nextTooltip =
    active.length === 0
      ? `${APP_TITLE} — ${serverStatus}`
      : active.length === 1
        ? `${APP_TITLE} — ${serverStatus} · Downloading (${Math.round(active[0]?.progress ?? 0)}%)`
        : `${APP_TITLE} — ${serverStatus} · ${active.length} downloading`;

  if (nextTooltip !== lastTrayTooltip) {
    lastTrayTooltip = nextTooltip;
    tray.setToolTip(nextTooltip);
  }
}

function updateMainWindowTaskbarProgress(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const active = trayStore
    .getAll()
    .filter(
      (item) =>
        item.status === "queued" ||
        item.status === "downloading" ||
        item.status === "post-processing",
    );

  let progress = -1;
  let mode: TaskbarProgressMode = "none";

  if (active.length > 0) {
    const hasDownloading = active.some((item) => item.status === "downloading");
    const hasPostProcessing = active.some(
      (item) => item.status === "post-processing",
    );

    if (hasPostProcessing && !hasDownloading) {
      progress = 2;
      mode = "indeterminate";
    } else {
      const average =
        active.reduce(
          (sum, item) => sum + Math.min(100, Math.max(0, item.progress)),
          0,
        ) /
        active.length /
        100;
      progress = Math.round(average * 200) / 200;
      mode = "normal";
    }
  }

  const nextKey = `${mode}:${progress}`;
  if (nextKey === lastMainProgressKey) return;
  lastMainProgressKey = nextKey;

  mainWindow.setProgressBar(progress, { mode });
}

function broadcastTrayDownloads(): void {
  updateTrayTooltip();
  updateMainWindowTaskbarProgress();
  if (trayWindow && !trayWindow.isDestroyed()) {
    trayWindow.webContents.send("tray:downloads-updated", trayStore.getAll());
  }
}

function broadcastSettingsChanged(settings: AppSettings): void {
  nativeTheme.themeSource = settings.theme;
  for (const win of [
    mainWindow,
    aboutWindow,
    settingsWindow,
    metadataWindow,
    trayWindow,
    ...playerWindows.keys(),
  ]) {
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
      preload: join(__dirname, "../preload/index.mjs"),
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

  if (env.ELECTRON_RENDERER_URL) {
    const trayUrl = new URL(env.ELECTRON_RENDERER_URL);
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
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.destroy();
    settingsWindow = null;
  }
  for (const win of playerWindows.keys()) {
    if (!win.isDestroyed()) {
      win.destroy();
    }
  }
  playerWindows.clear();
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
    createMainWindow();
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
      label: `Remote server: ${remoteServer ? `Online (${remoteServer.host}:${remoteServer.port})` : "Offline"}`,
      enabled: false,
    },
    { type: "separator" },
    {
      label: "Open Window",
      click: () => showMainWindow(false),
    },
    {
      label: "Settings",
      click: () => openSettingsWindow(),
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
  let isMoving = false;
  let moveEndTimer: NodeJS.Timeout | null = null;

  const clearMoveEndTimer = () => {
    if (moveEndTimer) {
      clearTimeout(moveEndTimer);
      moveEndTimer = null;
    }
  };

  const emitWindowState = () => {
    if (!win.isDestroyed()) {
      win.webContents.send("window:state-change", {
        isMaximized: win.isMaximized(),
        isFullScreen: win.isFullScreen(),
        isMoving,
      });
    }
  };

  const handleStateTransition = () => {
    clearMoveEndTimer();
    isMoving = false;
    emitWindowState();
  };

  const handleMove = () => {
    if (
      win.isDestroyed() ||
      win.isMaximized() ||
      win.isMinimized() ||
      win.isFullScreen()
    ) {
      return;
    }
    if (!isMoving) {
      isMoving = true;
      emitWindowState();
    }
    if (process.platform === "linux") {
      clearMoveEndTimer();
      moveEndTimer = setTimeout(() => {
        moveEndTimer = null;
        if (isMoving) {
          isMoving = false;
          emitWindowState();
        }
      }, 300);
    }
  };

  const handleMoved = () => {
    clearMoveEndTimer();
    if (!isMoving) return;
    isMoving = false;
    emitWindowState();
  };

  win.on("maximize", handleStateTransition);
  win.on("unmaximize", handleStateTransition);
  win.on("enter-full-screen", handleStateTransition);
  win.on("leave-full-screen", handleStateTransition);
  win.on("move", handleMove);
  win.on("moved", handleMoved);
  win.on("resized", handleMoved);
  win.on("closed", clearMoveEndTimer);
}
const iconPath = resolveAppIconPath();

const TITLEBAR_HEIGHT = 36;

function getTitleBarOverlayOptions(): Electron.TitleBarOverlayOptions {
  return {
    color: "#00000000",
    symbolColor: nativeTheme.shouldUseDarkColors ? "#fafafa" : "#09090b",
    height: TITLEBAR_HEIGHT,
  };
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1080,
    height: 760,
    minWidth: 860,
    minHeight: 620,
    show: false,
    windowStatePersistence: {
      bounds: true,
      displayMode: true,
    },
    titleBarStyle: "hidden",
    ...(process.platform === "darwin"
      ? { trafficLightPosition: { x: 12, y: 10 } }
      : { titleBarOverlay: getTitleBarOverlayOptions() }),
    autoHideMenuBar: true,
    backgroundColor: "#09090b",
    title: APP_TITLE,
    ...(iconPath
      ? { icon: tintDevIcon(nativeImage.createFromPath(iconPath)) }
      : {}),
    webPreferences: {
      preload: join(__dirname, "../preload/index.mjs"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.platform === "win32" && IS_DEV) {
    const appIcoPath = resolveAppIconIcoPath();
    if (appIcoPath) {
      mainWindow.setAppDetails({
        appId: STUDIO_APP_ID,
        appIconPath: appIcoPath,
        relaunchCommand: `"${process.execPath}" "${resolve(process.argv[1] ?? ".")}"`,
        relaunchDisplayName: APP_TITLE,
      });
    }
  }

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

  if (IS_DEV) {
    // Listen for console messages from the renderer (Vite app)
    mainWindow.webContents.on("console-message", (event) => {
      const { level, message, sourceId, lineNumber } = event;
      // Level 3 corresponds to 'error' (0: verbose, 1: info, 2: warning, 3: error)
      if (level === "error") {
        console.error(
          `[Renderer Error] ${message} (${sourceId}:${lineNumber})`,
        );
      }
    });
  }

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

  if (env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(env.ELECTRON_RENDERER_URL);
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
    height: 490,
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
      preload: join(__dirname, "../preload/index.mjs"),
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

  if (env.ELECTRON_RENDERER_URL) {
    const aboutUrl = new URL(env.ELECTRON_RENDERER_URL);
    aboutUrl.searchParams.set("window", "about");
    aboutWindow.loadURL(aboutUrl.toString());
  } else {
    aboutWindow.loadFile(join(__dirname, "../renderer/index.html"), {
      query: { window: "about" },
    });
  }
}

function createSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) {
      settingsWindow.restore();
    }
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  const iconPath = resolveAppIconPath();

  settingsWindow = new BrowserWindow({
    width: 1024,
    height: 680,
    minWidth: 1024,
    minHeight: 680,
    resizable: false,
    minimizable: false,
    maximizable: false,
    show: false,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: "#09090b",
    title: "Settings",
    ...(iconPath
      ? { icon: tintDevIcon(nativeImage.createFromPath(iconPath)) }
      : {}),
    webPreferences: {
      preload: join(__dirname, "../preload/index.mjs"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  settingsWindow.setMenuBarVisibility(false);

  settingsWindow.on("ready-to-show", () => {
    settingsWindow?.show();
  });

  settingsWindow.on("closed", () => {
    settingsWindow = null;
  });

  settingsWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: "deny" };
  });

  if (env.ELECTRON_RENDERER_URL) {
    const settingsUrl = new URL(env.ELECTRON_RENDERER_URL);
    settingsUrl.searchParams.set("window", "settings");
    settingsWindow.loadURL(settingsUrl.toString());
  } else {
    settingsWindow.loadFile(join(__dirname, "../renderer/index.html"), {
      query: { window: "settings" },
    });
  }
}

function openMetadataWindow(filePath: string): void {
  if (!existsSync(resolve(filePath))) return;
  if (metadataWindow && !metadataWindow.isDestroyed()) {
    metadataFilePath = resolve(filePath);
    if (metadataWindow.isMinimized()) metadataWindow.restore();
    metadataWindow.setTitle(metadataEditorTitle(metadataFilePath));
    metadataWindow.webContents.send(
      "metadata-editor:file-changed",
      metadataFilePath,
    );
    metadataWindow.show();
    metadataWindow.focus();
    return;
  }
  metadataFilePath = resolve(filePath);
  metadataWindow = new BrowserWindow({
    width: 760,
    height: 760,
    minWidth: 580,
    minHeight: 560,
    show: false,
    titleBarStyle: "hidden",
    autoHideMenuBar: true,
    backgroundColor: "#09090b",
    ...(iconPath
      ? { icon: tintDevIcon(nativeImage.createFromPath(iconPath)) }
      : {}),
    title: metadataEditorTitle(metadataFilePath),
    webPreferences: {
      preload: join(__dirname, "../preload/index.mjs"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  metadataWindow.setMenuBarVisibility(false);
  metadataWindow.on("ready-to-show", () => metadataWindow?.show());
  metadataWindow.on("closed", () => {
    metadataWindow = null;
    metadataFilePath = null;
  });
  metadataWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: "deny" };
  });
  if (env.ELECTRON_RENDERER_URL) {
    const editorUrl = new URL(env.ELECTRON_RENDERER_URL);
    editorUrl.searchParams.set("window", "metadata");
    editorUrl.searchParams.set("file", metadataFilePath);
    metadataWindow.loadURL(editorUrl.toString());
  } else {
    metadataWindow.loadFile(join(__dirname, "../renderer/index.html"), {
      query: { window: "metadata", file: metadataFilePath },
    });
  }
}

function openSettingsWindow(): void {
  hideTrayWindow();
  createSettingsWindow();
}

function buildPlayerMediaState(
  input: string | PlayerMediaPayload,
): PlayerMediaState {
  return buildSharedPlayerMediaState(input, allowedMediaPaths, MEDIA_PROTOCOL);
}

async function resolvePlayerMediaState(
  input: string | PlayerMediaPayload,
): Promise<PlayerMediaState> {
  const ffmpegBin = await getConfiguredFfmpegBin();
  return resolveSharedPlayerMediaState(
    input,
    allowedMediaPaths,
    ffmpegBin,
    MEDIA_PROTOCOL,
  );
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
  protocol.handle(
    MEDIA_PROTOCOL,
    createMediaProtocolHandler({
      allowedMediaPaths,
      allowedSubtitlePaths,
      subtitleCache,
      getFfmpegBin: getConfiguredFfmpegBin,
    }),
  );
}

async function broadcastPlaylistsUpdated(): Promise<void> {
  if (playerWindows.size === 0) return;
  const all = await runtime.runPromise(
    Effect.gen(function* () {
      const svc = yield* PlaylistService;
      return yield* svc.getAll;
    }),
  );
  for (const win of playerWindows.keys()) {
    if (!win.isDestroyed()) {
      win.webContents.send("player:playlists-updated", all);
    }
  }
}

function getLastPlayerWindow(): [BrowserWindow, PlayerWindowState] | null {
  const entries = Array.from(playerWindows.entries());
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i];
    if (entry && !entry[0].isDestroyed()) {
      return entry;
    }
  }
  return null;
}

async function switchPlayerWindowMedia(
  win: BrowserWindow,
  state: PlayerWindowState,
  media: string | PlayerMediaPayload,
): Promise<void> {
  const seq = ++state.mediaResolutionSeq;
  const resolution = resolvePlayerMediaState(media);
  state.pendingMediaResolution = resolution;
  const nextMedia = await resolution;
  if (seq !== state.mediaResolutionSeq) return;
  state.currentMedia = nextMedia;
  if (!win.isDestroyed()) {
    win.setTitle(
      nextMedia.title
        ? `${nextMedia.title} — ${APP_TITLE}`
        : `${APP_TITLE} Player`,
    );
    win.webContents.send("player:media-changed", nextMedia);
  }
}

function createPlayerWindow(media?: string | PlayerMediaPayload): void {
  const nextMedia = media === undefined ? null : buildPlayerMediaState(media);
  const state: PlayerWindowState = {
    currentMedia: nextMedia,
    pendingMediaResolution: null,
    mediaResolutionSeq: 0,
    playbackState: {
      hasMedia: false,
      isPlaying: false,
      hasPrevious: false,
      hasNext: false,
    },
  };

  const iconPath = resolvePlayerIconPath();

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 1100,
    minHeight: 380,
    resizable: true,
    minimizable: true,
    maximizable: true,
    windowStatePersistence: {
      bounds: true,
      displayMode: true,
    },
    show: false,
    titleBarStyle: "hidden",
    ...(process.platform === "darwin"
      ? { trafficLightPosition: { x: 12, y: 10 } }
      : { titleBarOverlay: getTitleBarOverlayOptions() }),
    autoHideMenuBar: true,
    backgroundColor: "#09090b",
    title: nextMedia?.title
      ? `${nextMedia.title} — ${APP_TITLE}`
      : `${APP_TITLE} Player`,
    ...(iconPath
      ? { icon: tintDevIcon(nativeImage.createFromPath(iconPath)) }
      : {}),
    webPreferences: {
      preload: join(__dirname, "../preload/index.mjs"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  playerWindows.set(win, state);

  if (media !== undefined) {
    const seq = ++state.mediaResolutionSeq;
    state.pendingMediaResolution = resolvePlayerMediaState(media).then(
      (resolved) => {
        if (seq === state.mediaResolutionSeq) {
          state.currentMedia = resolved;
          if (!win.isDestroyed()) {
            win.setTitle(
              resolved.title
                ? `${resolved.title} — ${APP_TITLE}`
                : `${APP_TITLE} Player`,
            );
          }
        }
        return resolved;
      },
    );
  }

  if (process.platform === "win32") {
    const playerIcoPath = resolvePlayerIconIcoPath();
    const relaunchCommand = app.isPackaged
      ? `"${process.execPath}" ${PLAYER_MODE_FLAG}`
      : `"${process.execPath}" "${resolve(process.argv[1] ?? ".")}" ${PLAYER_MODE_FLAG}`;
    win.setAppDetails({
      appId: PLAYER_APP_ID,
      ...(playerIcoPath ? { appIconPath: playerIcoPath } : {}),
      relaunchCommand,
      relaunchDisplayName: IS_DEV ? "YTD Studio [DEV]" : "YTD Studio",
    });
  }

  win.setMenuBarVisibility(false);
  attachWindowStateListeners(win);

  win.on("ready-to-show", () => {
    win.show();
    applyPlayerThumbarButtons(win, state.playbackState);
  });

  win.on("show", () => {
    applyPlayerThumbarButtons(win, state.playbackState);
  });

  win.on("closed", () => {
    playerWindows.delete(win);
  });

  win.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: "deny" };
  });

  if (IS_DEV) {
    // Listen for console messages from the renderer (Vite app)
    win.webContents.on("console-message", (event) => {
      const { level, message, sourceId, lineNumber } = event;
      // Level 3 corresponds to 'error' (0: verbose, 1: info, 2: warning, 3: error)
      if (level === "error") {
        console.error(
          `[Renderer Error] ${message} (${sourceId}:${lineNumber})`,
        );
      }
    });
  }

  if (env.ELECTRON_RENDERER_URL) {
    const playerUrl = new URL(env.ELECTRON_RENDERER_URL);
    playerUrl.searchParams.set("window", "player");
    win.loadURL(playerUrl.toString());
  } else {
    win.loadFile(join(__dirname, "../renderer/index.html"), {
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
  const startedItem = trayStore.getById(payload.id);
  if (startedItem && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("downloads:started", startedItem);
  }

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

function applyLoginItem(openAtLogin: boolean, args?: string[]) {
  if (process.platform !== "win32" || !app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin, path: process.execPath, args });
}

function registerIpcHandlers(): void {
  ipcMain.handle("remote:get-status", () =>
    remoteServer
      ? { running: true, host: remoteServer.host, port: remoteServer.port }
      : { running: false },
  );
  ipcMain.handle("remote:get-pairing", () => {
    if (!remoteServer) throw new Error("Remote server is not running.");
    return {
      host: remoteServer.host,
      port: remoteServer.port,
      token: remoteServer.token,
    };
  });
  ipcMain.handle(
    "remote:get-devices",
    () => remoteServer?.getConnectedDevices() ?? [],
  );
  ipcMain.handle("remote:revoke-device", (_event, id: string) => {
    if (typeof id !== "string") return false;
    return remoteServer?.revokeDevice(id) ?? false;
  });
  ipcMain.handle("remote:revoke-all-devices", () => {
    remoteServer?.revokeAllDevices();
  });

  ipcMain.handle("metadata-editor:open", (_event, filePath: string) =>
    openMetadataWindow(filePath),
  );
  ipcMain.handle("metadata-editor:get", async (_event, filePath: string) => {
    if (!metadataFilePath || resolve(filePath) !== metadataFilePath)
      throw new Error("Metadata editor file does not match the active window.");
    return readEditableMetadata(
      metadataFilePath,
      await getConfiguredFfmpegBin(),
    );
  });
  ipcMain.handle(
    "metadata-editor:save",
    async (
      _event,
      filePath: string,
      tags: Record<string, string>,
      subtitles: { name: string; language: string; content: string }[],
      embedSubtitles: boolean,
    ) => {
      if (!metadataFilePath || resolve(filePath) !== metadataFilePath)
        throw new Error(
          "Metadata editor file does not match the active window.",
        );
      await saveEditableMetadata(
        metadataFilePath,
        await getConfiguredFfmpegBin(),
        tags,
        subtitles,
        embedSubtitles,
      );
    },
  );
  ipcMain.handle("app:restart", () => {
    app.relaunch();
    isQuitting = true;
    app.quit();
  });

  ipcMain.handle("app:get-about-info", () => ({
    name: app.getName(),
    appVersion: app.getVersion(),
    electronVersion: process.versions.electron,
    chromiumVersion: process.versions.chrome,
    v8Version: process.versions.v8,
  }));

  ipcMain.handle("updater:get-state", (): UpdateState => getUpdateState());
  ipcMain.handle("updater:check", () => checkForUpdates());
  ipcMain.handle("updater:download", () => downloadUpdate());
  ipcMain.handle("updater:install", () => {
    quitAndInstallUpdate();
  });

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

  ipcMain.handle(
    "window:set-progress-bar",
    (event, progress: number, mode: TaskbarProgressMode = "normal") => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (!win || win.isDestroyed()) return;
      const clampedProgress =
        mode === "none"
          ? -1
          : mode === "indeterminate"
            ? 2
            : Math.min(1, Math.max(0, progress));
      win.setProgressBar(clampedProgress, { mode });
    },
  );

  ipcMain.handle(
    "window:set-title-bar-overlay",
    (event, options: { color?: string; symbolColor?: string }) => {
      if (process.platform === "darwin") return;
      const win = BrowserWindow.fromWebContents(event.sender);
      if (
        !win ||
        win.isDestroyed() ||
        typeof win.setTitleBarOverlay !== "function"
      ) {
        return;
      }
      const color = options.color ?? "#00000000";
      win.setTitleBarOverlay({
        color,
        ...(options.symbolColor ? { symbolColor: options.symbolColor } : {}),
        height: TITLEBAR_HEIGHT,
      });
    },
  );

  ipcMain.handle("tray:get-downloads", () => trayStore.getAll());

  ipcMain.handle("tray:hide", () => {
    hideTrayWindow();
  });

  ipcMain.handle("tray:open-window", () => {
    showMainWindow(false);
  });

  ipcMain.handle("tray:open-settings", () => {
    openSettingsWindow();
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
    async (
      _event,
      media: string | PlayerMediaPayload,
      options?: { newWindow?: boolean },
    ) => {
      if (!options?.newWindow) {
        const existing = getLastPlayerWindow();
        if (existing) {
          const [win, state] = existing;
          if (win.isMinimized()) win.restore();
          win.show();
          win.focus();
          await switchPlayerWindowMedia(win, state, media);
          return;
        }
      }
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
          extensions: PLAYER_MEDIA_DIALOG_EXTENSIONS,
        },
        { name: "All files", extensions: ["*"] },
      ],
    };
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);
    return result.canceled ? null : (result.filePaths[0] ?? null);
  });

  ipcMain.handle(
    "player:set-taskbar-playback-state",
    (event, playback: TaskbarPlaybackState) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const state = win ? playerWindows.get(win) : undefined;
      if (!win || !state || win.isDestroyed()) return;
      state.playbackState = playback;
      applyPlayerThumbarButtons(win, playback);
    },
  );

  ipcMain.handle("player:get-media", async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const state = win ? playerWindows.get(win) : undefined;
    if (!state) return null;
    if (state.pendingMediaResolution) {
      await state.pendingMediaResolution;
    }
    return state.currentMedia;
  });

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
    async (event, trackId: string): Promise<string | null> => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const state = win ? playerWindows.get(win) : undefined;
      const embeddedMatch = /^embedded:(\d+)$/.exec(trackId);
      const sidecarMatch = /^sidecar:(.+)$/.exec(trackId);
      let filePath: string;
      let streamIndex: number | null = null;

      if (embeddedMatch && state?.currentMedia) {
        filePath = resolve(state.currentMedia.filePath);
        streamIndex = Number(embeddedMatch[1]);
        if (!allowedMediaPaths.has(filePath)) return null;
      } else if (sidecarMatch) {
        const sidecarPath = sidecarMatch[1];
        if (!sidecarPath) return null;
        filePath = resolve(sidecarPath);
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
    "player:get-lyrics",
    async (_event, filePath: string): Promise<string | null> => {
      const resolvedPath = resolve(filePath);
      if (!allowedMediaPaths.has(resolvedPath) || !existsSync(resolvedPath)) {
        return null;
      }
      const ffmpegBin = await getConfiguredFfmpegBin();
      return readLyricsForAudio(resolvedPath, ffmpegBin);
    },
  );

  ipcMain.handle(
    "player:pick-subtitle",
    async (event): Promise<PlayerSubtitleTrack | null> => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const dialogOptions: Electron.OpenDialogOptions = {
        title: "Select Subtitle File",
        properties: ["openFile"],
        filters: [
          {
            name: "Subtitles",
            extensions: SUBTITLE_DIALOG_EXTENSIONS,
          },
        ],
      };
      const result = win
        ? await dialog.showOpenDialog(win, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions);
      if (result.canceled || result.filePaths.length === 0) {
        return null;
      }
      const selectedPath = result.filePaths[0];
      if (!selectedPath) return null;
      const pickedPath = resolve(selectedPath);
      allowedSubtitlePaths.add(pickedPath);
      return buildSidecarSubtitleTrack(pickedPath, MEDIA_PROTOCOL);
    },
  );

  ipcMain.handle(
    "player:switch-media",
    async (event, media: string | PlayerMediaPayload) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const state = win ? playerWindows.get(win) : undefined;
      if (!win || !state) return;
      await switchPlayerWindowMedia(win, state, media);
    },
  );

  ipcMain.handle(
    "player:pick-playlist-media",
    async (event): Promise<MediaPayload[]> => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const options: OpenDialogOptions = {
        title: "Add Media to Playlist",
        properties: ["openFile", "multiSelections"],
        filters: [
          {
            name: "Video and audio",
            extensions: PLAYER_MEDIA_DIALOG_EXTENSIONS,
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
      const ffmpegBin = await getConfiguredFfmpegBin();
      return Promise.all(
        result.filePaths.map(async (picked) => {
          const resolvedPath = resolve(picked);
          allowedMediaPaths.add(resolvedPath);
          const embedded = await readEmbeddedMediaMetadata(
            resolvedPath,
            ffmpegBin,
          );
          return {
            filepath: resolvedPath,
            title: embedded.title || basename(resolvedPath),
            ...(embedded.uploader ? { uploader: embedded.uploader } : {}),
            mode: resolveMediaMode(resolvedPath),
          };
        }),
      );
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
          const history = yield* HistoryService;
          const historyItems = yield* history.get;
          const urlByPath = new Map<string, string>();
          for (const item of historyItems) {
            if (item.filePath && item.url) {
              urlByPath.set(normalizeMediaPath(item.filePath), item.url);
            }
          }
          const enrichedPlaylist: PlayerMediaPlaylist = {
            ...playlist,
            medias: playlist.medias.map((media) => ({
              ...media,
              originalUrl:
                media.originalUrl ??
                urlByPath.get(normalizeMediaPath(media.filepath)),
            })),
          };
          const svc = yield* PlaylistService;
          return yield* svc.save(enrichedPlaylist);
        }),
      );
      for (const item of saved.medias) {
        allowedMediaPaths.add(resolve(item.filepath));
      }
      await broadcastPlaylistsUpdated();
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
      await broadcastPlaylistsUpdated();
    },
  );

  ipcMain.handle("library:get-folders", () =>
    runtime.runPromise(
      Effect.gen(function* () {
        const svc = yield* MediaLibraryService;
        return yield* svc.getFolders;
      }),
    ),
  );

  ipcMain.handle("library:add-folder", (_event, folderPath: string) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const svc = yield* MediaLibraryService;
        return yield* svc.addFolder(folderPath);
      }),
    ),
  );

  ipcMain.handle("library:remove-folder", (_event, folderPath: string) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const svc = yield* MediaLibraryService;
        return yield* svc.removeFolder(folderPath);
      }),
    ),
  );

  ipcMain.handle(
    "library:scan",
    (_event, options?: { skipCloudCheck?: boolean }) =>
      runtime.runPromise(
        Effect.gen(function* () {
          const svc = yield* MediaLibraryService;
          const items = yield* svc.scan(options);
          return items.map((item) => {
            if (item.storage === "cloud") return item;
            allowedMediaPaths.add(resolve(item.filepath));
            const previewUrl =
              item.kind === "image"
                ? `${MEDIA_PROTOCOL}://file?path=${encodeURIComponent(item.filepath)}`
                : `${MEDIA_PROTOCOL}://file/thumbnail?path=${encodeURIComponent(item.filepath)}`;
            return {
              ...item,
              previewUrl,
            };
          });
        }),
      ),
  );

  ipcMain.handle(
    "library:delete-item",
    async (_event, path: string, from: DeleteFrom) => {
      runtime.runPromise(
        Effect.gen(function* () {
          const svc = yield* MediaLibraryService;
          yield* svc.deleteItem(path, from);
        }),
      );
    },
  );

  void runtime
    .runPromise(
      Effect.gen(function* () {
        const svc = yield* MediaLibraryService;
        return yield* svc.watch(() => {
          for (const win of BrowserWindow.getAllWindows()) {
            if (!win.isDestroyed()) {
              win.webContents.send("library:changed");
            }
          }
        });
      }),
    )
    .then((stopWatching) => {
      app.once("before-quit", () => {
        stopWatching();
      });
    });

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
    "settings:get-startup-graphics",
    () => startupGraphicsSettings,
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
      if (process.platform === "win32" && app.isPackaged) {
        applyLoginItem(
          launchAtStartup,
          process.argv[1] ? [path.join(process.argv[1])] : [],
        );
      }
      broadcastSettingsChanged(updated);
      if (updated.updateChannel !== getUpdateState().channel) {
        void setUpdateChannel(updated.updateChannel);
      }
      return updated;
    },
  );

  ipcMain.handle("settings:reset", async () => {
    const updated = await runtime.runPromise(
      Effect.gen(function* () {
        const settings = yield* SettingsService;
        return yield* settings.update(getDefaultSettings());
      }),
    );
    closeToTaskbar = updated.closeToTaskbar;
    startMinimizedToTray = updated.startMinimizedToTray;
    launchAtStartup = updated.launchAtStartup;
    if (process.platform === "win32" && app.isPackaged) {
      applyLoginItem(launchAtStartup);
    }
    broadcastSettingsChanged(updated);
    if (updated.updateChannel !== getUpdateState().channel) {
      void setUpdateChannel(updated.updateChannel);
    }
    return updated;
  });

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

  ipcMain.handle("saved-queue:get", () =>
    runtime.runPromise(
      Effect.gen(function* () {
        const savedQueue = yield* SavedQueueService;
        return yield* savedQueue.get;
      }),
    ),
  );
  ipcMain.handle("saved-queue:save", (_event, items: DownloadItem[]) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const savedQueue = yield* SavedQueueService;
        yield* savedQueue.save(items);
        if (trayWindow && !trayWindow.isDestroyed()) {
          trayWindow.webContents.send("saved-queue:updated", items);
        }
      }),
    ),
  );
  ipcMain.handle("download-queue-progress:get", () =>
    runtime.runPromise(
      Effect.gen(function* () {
        const savedQueue = yield* SavedQueueService;
        return yield* savedQueue.getProgress;
      }),
    ),
  );
  ipcMain.handle(
    "download-queue-progress:save",
    (_event, snapshot: QueueProgressSnapshot) =>
      runtime.runPromise(
        Effect.gen(function* () {
          const savedQueue = yield* SavedQueueService;
          yield* savedQueue.saveProgress(snapshot);
        }),
      ),
  );

  ipcMain.handle("system:check-binaries", () =>
    runtime.runPromise(
      Effect.gen(function* () {
        const ytdlp = yield* YtDlpService;
        return yield* ytdlp.checkBinaries;
      }),
    ),
  );

  ipcMain.handle(
    "system:select-directory",
    async (event, actualOutputDir?: string) => {
      const result = await dialog.showOpenDialog({
        defaultPath: actualOutputDir,
        properties: ["openDirectory", "createDirectory"],
      });
      if (result.canceled || result.filePaths.length === 0) {
        return null;
      }
      return result.filePaths[0];
    },
  );

  ipcMain.handle("system:open-path", async (_event, targetPath: string) => {
    await shell.openPath(targetPath);
  });

  ipcMain.handle("system:open-studio", async (_event) => {
    showMainWindow();
  });

  ipcMain.handle("system:show-in-folder", (_event, filePath: string) => {
    shell.showItemInFolder(filePath);
  });

  ipcMain.handle("system:read-clipboard", () => {
    return clipboard.readText();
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

async function hydrateMainState(): Promise<AppSettings["updateChannel"]> {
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
    if (process.platform === "win32" && app.isPackaged) {
      applyLoginItem(launchAtStartup);
    }
    if (history.length > 0) {
      trayStore.initFromHistory(history);
      broadcastTrayDownloads();
    }
    return settings.updateChannel;
  } catch {
    // Fallback to defaults if initial hydration fails
    return inferUpdateChannel(app.getVersion());
  }
}

app.setName("YTD Studio");
if (IS_DEV) {
  const devDataDir = join(app.getPath("appData"), "YTD Studio Dev");
  app.setPath("userData", devDataDir);
  app.setPath("sessionData", devDataDir);
}
if (process.platform === "win32") {
  app.setAppUserModelId(STUDIO_APP_ID);
}

function hasPlayerFlag(args: string[]): boolean {
  return args.some((arg) => arg === PLAYER_MODE_FLAG);
}

if (process.platform === "linux") {
  // Require portal v4 so file chooser dialogs honor defaultPath, falling back to native dialogs otherwise.
  app.commandLine.appendSwitch("xdg-portal-required-version", "4");
}

const startupGraphicsSettings = readStartupGraphicsSettings();
if (!startupGraphicsSettings.hardwareAcceleration) {
  app.disableHardwareAcceleration();
} else if (
  process.platform === "win32" &&
  !startupGraphicsSettings.directCompositionOverlays
) {
  // Keep video inside Chromium's layer tree so frames don't drift during resize drags.
  app.commandLine.appendSwitch("disable-direct-composition-video-overlays");
}

const gotTheLock = IS_DEV ? true : app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, commandLine) => {
    const args = commandLine.slice(1);
    const mediaPath =
      process.platform === "win32" ? getMediaFileFromArgs(args) : null;
    if (mediaPath) {
      createPlayerWindow(mediaPath);
      return;
    }
    if (hasPlayerFlag(args)) {
      createPlayerWindow();
      return;
    }
    showMainWindow();
  });

  const YT_DLP_CHECK_INTERVAL_MS = {
    daily: 24 * 60 * 60 * 1000,
    weekly: 7 * 24 * 60 * 60 * 1000,
    monthly: 30 * 24 * 60 * 60 * 1000,
  } as const;

  const runPeriodicYtDlpCheck = async () => {
    await runtime.runPromise(
      Effect.gen(function* () {
        const settingsService = yield* SettingsService;
        const ytdlp = yield* YtDlpService;
        const settings = yield* settingsService.get;
        const intervalMs =
          YT_DLP_CHECK_INTERVAL_MS[settings.ytDlpCheckInterval];
        const lastCheck = settings.lastYtDlpCheckAt;

        if (lastCheck !== null && Date.now() - lastCheck < intervalMs) {
          return;
        }

        yield* ytdlp.checkBinaries;
        yield* settingsService
          .update({ lastYtDlpCheckAt: Date.now() })
          .pipe(Effect.catch(() => Effect.void));
      }),
    );
  };

  const schedulePeriodicYtDlpCheck = () => {
    void runPeriodicYtDlpCheck();
    const timer = setInterval(
      () => {
        void runPeriodicYtDlpCheck();
      },
      60 * 60 * 1000,
    );
    timer.unref();
  };

  app.whenReady().then(async () => {
    app.setAboutPanelOptions({
      applicationName: APP_TITLE,
      applicationVersion: app.getVersion(),
      version: `Electron ${process.versions.electron} • Vite ${BUILD_VITE_VERSION}`,
      copyright: "Copyright © 2026 YTD Studio",
    });
    registerMediaProtocol();
    registerIpcHandlers();
    if (process.platform === "win32") {
      nativeTheme.on("updated", () => {
        for (const [win, state] of playerWindows.entries()) {
          applyPlayerThumbarButtons(win, state.playbackState);
        }
      });
    }
    const initialUpdateChannel = await hydrateMainState();
    try {
      remoteServer = await startRemoteServer(
        {
          getDownloads: () => trayStore.getAll(),
          fetchMetadata: (url) =>
            runtime.runPromise(
              Effect.gen(function* () {
                const ytdlp = yield* YtDlpService;
                return yield* ytdlp.fetchMetadata(url);
              }),
            ),
          startDownload: startDownloadFromMain,
          cancelDownload: async (id) => {
            const cancelled = await runtime.runPromise(
              Effect.gen(function* () {
                const ytdlp = yield* YtDlpService;
                return yield* ytdlp.cancelDownload(id);
              }),
            );
            if (trayStore.markCancelled(id)) broadcastTrayDownloads();
            return cancelled;
          },
          getSubtitleTracks: async (filePath) => {
            const resolvedPath = resolve(filePath);
            if (!existsSync(resolvedPath)) return [];
            const ffmpegBin = await getConfiguredFfmpegBin();
            return discoverSubtitlesForVideo(
              resolvedPath,
              ffmpegBin,
              MEDIA_PROTOCOL,
              allowedSubtitlePaths,
            );
          },
          getSubtitleContent: async (filePath, trackId) => {
            const embeddedMatch = /^embedded:(\d+)$/.exec(trackId);
            const sidecarMatch = /^sidecar:(.+)$/.exec(trackId);
            let subtitlePath = resolve(filePath);
            let streamIndex: number | null = null;
            if (embeddedMatch) streamIndex = Number(embeddedMatch[1]);
            else if (sidecarMatch?.[1]) subtitlePath = resolve(sidecarMatch[1]);
            else return null;
            if (embeddedMatch && !existsSync(subtitlePath)) return null;
            const ffmpegBin = await getConfiguredFfmpegBin();
            return extractWebVttContent(
              subtitlePath,
              streamIndex,
              ffmpegBin,
              subtitleCache,
            );
          },
        },
        join(app.getPath("userData"), "remote-control.json"),
        !app.isPackaged,
      );
    } catch (error) {
      console.error("Remote server failed to start", error);
      if (error instanceof RemoteServerError) {
        dialog.showErrorBox("Remote server unavailable", error.message);
      }
    }
    for (const window of [mainWindow, trayWindow, settingsWindow]) {
      if (window && !window.isDestroyed()) {
        window.webContents.send(
          "remote:status-updated",
          remoteServer
            ? {
                running: true,
                host: remoteServer.host,
                port: remoteServer.port,
              }
            : { running: false },
        );
      }
    }
    updateTrayTooltip();
    schedulePeriodicYtDlpCheck();
    initAutoUpdater((updateState) => {
      for (const win of [mainWindow, aboutWindow, settingsWindow]) {
        if (win && !win.isDestroyed()) {
          win.webContents.send("updater:state-changed", updateState);
        }
      }
    }, initialUpdateChannel);
    createTray();
    createTrayWindow();
    const startupArgs = process.argv.slice(1);
    const startupMediaPath =
      process.platform === "win32" ? getMediaFileFromArgs(startupArgs) : null;
    const openPlayerOnly = Boolean(
      startupMediaPath || hasPlayerFlag(startupArgs),
    );

    if (!startMinimizedToTray && !openPlayerOnly) {
      createMainWindow();
    }
    if (openPlayerOnly) {
      createPlayerWindow(startupMediaPath ?? undefined);
    }

    app.on("activate", () => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        createMainWindow();
      } else {
        showMainWindow();
      }
    });
  });
}

app.on("before-quit", () => {
  isQuitting = true;
  disposeAutoUpdater();
  remoteServer?.server.close();
  remoteServer = null;
  updateTrayTooltip();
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
