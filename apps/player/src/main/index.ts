import { Effect, Layer, ManagedRuntime } from "effect";
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  nativeImage,
  type OpenDialogOptions,
  protocol,
  shell,
} from "electron";
import { existsSync } from "fs";
import { basename, join, resolve } from "path";

import {
  MEDIA_PROTOCOL,
  PLAYER_MEDIA_DIALOG_EXTENSIONS,
  SUBTITLE_DIALOG_EXTENSIONS,
  resolveMediaMode,
  type MediaPayload,
  type PlayerMediaPayload,
  type PlayerMediaPlaylist,
  type PlayerMediaState,
  type PlayerSettings,
  type PlayerSubtitleTrack,
  type TaskbarProgressMode,
} from "@ytd/shared";
import {
  PlayerSettingsService,
  PlaylistService,
  buildPlayerMediaState as buildSharedPlayerMediaState,
  buildSidecarSubtitleTrack,
  createMediaProtocolHandler,
  discoverSubtitlesForVideo,
  extractWebVttContent,
  getMediaFileFromArgs,
  makePlayerSettingsServiceLive,
  makePlaylistServiceLive,
  readEmbeddedMediaMetadata,
  readLyricsForAudio,
  resolvePlayerMediaState as resolveSharedPlayerMediaState,
} from "@ytd/shared/node";

const PlayerSettingsServiceLive = makePlayerSettingsServiceLive(() =>
  app.getPath("userData"),
);
const PlaylistServiceLive = makePlaylistServiceLive(() =>
  join(app.getPath("userData"), "playlists"),
);

const AppLayer = Layer.mergeAll(PlayerSettingsServiceLive, PlaylistServiceLive);
const runtime = ManagedRuntime.make(AppLayer);

const IS_DEV = !app.isPackaged;
const APP_TITLE = IS_DEV ? "YTD Player [DEV]" : "YTD Player";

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

let playerWindow: BrowserWindow | null = null;
let currentPlayerMedia: PlayerMediaState | null = null;
let pendingOpenFile: string | null = null;

const allowedMediaPaths = new Set<string>();
const allowedSubtitlePaths = new Set<string>();
const subtitleCache = new Map<string, string>();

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
    const alpha = bitmap[i + 3]! / 255;
    const blue = bitmap[i];
    const green = bitmap[i + 1];
    const red = bitmap[i + 2];
    if (red! > green! * 1.2 && red! > blue! * 1.2) {
      const shade = red! / 255;
      bitmap[i] = Math.round(0xf8 * shade * alpha); // B
      bitmap[i + 1] = Math.round(0xbd * shade * alpha); // G
      bitmap[i + 2] = Math.round(0x38 * shade * alpha); // R
    }
  }
  return nativeImage.createFromBitmap(bitmap, { width, height });
}

function buildPlayerMediaState(
  input: string | PlayerMediaPayload,
): PlayerMediaState {
  return buildSharedPlayerMediaState(input, allowedMediaPaths, MEDIA_PROTOCOL);
}

let pendingMediaResolution: Promise<PlayerMediaState> | null = null;
let mediaResolutionSeq = 0;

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
        const svc = yield* PlayerSettingsService;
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

function createPlayerWindow(media?: string | PlayerMediaPayload): void {
  const nextMedia = media === undefined ? null : buildPlayerMediaState(media);
  if (nextMedia) currentPlayerMedia = nextMedia;

  if (playerWindow && !playerWindow.isDestroyed()) {
    if (playerWindow.isMinimized()) {
      playerWindow.restore();
    }
    playerWindow.show();
    playerWindow.focus();
    if (media !== undefined) {
      const seq = ++mediaResolutionSeq;
      const resolution = resolvePlayerMediaState(media);
      pendingMediaResolution = resolution;
      void resolution.then((resolved) => {
        if (seq !== mediaResolutionSeq) return;
        currentPlayerMedia = resolved;
        if (playerWindow && !playerWindow.isDestroyed()) {
          playerWindow.setTitle(
            resolved.title ? `${resolved.title} — ${APP_TITLE}` : APP_TITLE,
          );
          playerWindow.webContents.send("player:media-changed", resolved);
        }
      });
    }
    return;
  }

  if (media !== undefined) {
    const seq = ++mediaResolutionSeq;
    pendingMediaResolution = resolvePlayerMediaState(media).then((resolved) => {
      if (seq === mediaResolutionSeq) {
        currentPlayerMedia = resolved;
        if (playerWindow && !playerWindow.isDestroyed()) {
          playerWindow.setTitle(
            resolved.title ? `${resolved.title} — ${APP_TITLE}` : APP_TITLE,
          );
        }
      }
      return resolved;
    });
  } else {
    pendingMediaResolution = null;
  }

  const iconPath = resolveAppIconPath();

  playerWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 1100,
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
    title: nextMedia?.title ? `${nextMedia.title} — ${APP_TITLE}` : APP_TITLE,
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
    void shell.openExternal(details.url);
    return { action: "deny" };
  });

  if (process.env["ELECTRON_RENDERER_URL"]) {
    void playerWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    void playerWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }
}

async function switchPlayerMedia(
  media: string | PlayerMediaPayload,
): Promise<void> {
  const seq = ++mediaResolutionSeq;
  const resolution = resolvePlayerMediaState(media);
  pendingMediaResolution = resolution;
  const nextMedia = await resolution;
  if (seq !== mediaResolutionSeq) return;
  currentPlayerMedia = nextMedia;
  if (playerWindow && !playerWindow.isDestroyed()) {
    playerWindow.setTitle(
      nextMedia.title ? `${nextMedia.title} — ${APP_TITLE}` : APP_TITLE,
    );
    playerWindow.webContents.send("player:media-changed", nextMedia);
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle("window:get-state", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? playerWindow;
    return {
      isMaximized: win?.isMaximized() ?? false,
      isFullScreen: win?.isFullScreen() ?? false,
      platform: process.platform,
    };
  });

  ipcMain.handle("window:minimize", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? playerWindow;
    win?.minimize();
  });

  ipcMain.handle("window:toggle-maximize", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? playerWindow;
    if (!win) return;
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
  });

  ipcMain.handle("window:close", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? playerWindow;
    win?.close();
  });

  ipcMain.handle(
    "window:set-progress-bar",
    (event, progress: number, mode: TaskbarProgressMode = "normal") => {
      const win = BrowserWindow.fromWebContents(event.sender) ?? playerWindow;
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
    "player:start",
    (_event, media: string | PlayerMediaPayload) => {
      createPlayerWindow(media);
    },
  );

  ipcMain.handle("player:open", () => {
    createPlayerWindow();
  });

  ipcMain.handle("player:pick-media", async (event): Promise<string | null> => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? playerWindow;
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

  ipcMain.handle("player:get-media", async () => {
    if (pendingMediaResolution) {
      await pendingMediaResolution;
    }
    return currentPlayerMedia;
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
      const win = BrowserWindow.fromWebContents(event.sender) ?? playerWindow;
      const dialogOptions: OpenDialogOptions = {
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
    async (_event, media: string | PlayerMediaPayload) => {
      await switchPlayerMedia(media);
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
        const settings = yield* PlayerSettingsService;
        return yield* settings.get;
      }),
    ),
  );

  ipcMain.handle(
    "settings:update",
    async (_event, partial: Partial<PlayerSettings>) => {
      const updated = await runtime.runPromise(
        Effect.gen(function* () {
          const settings = yield* PlayerSettingsService;
          return yield* settings.update(partial);
        }),
      );
      if (playerWindow && !playerWindow.isDestroyed()) {
        playerWindow.webContents.send("settings:changed", updated);
      }
      return updated;
    },
  );

  ipcMain.handle("system:open-path", async (_event, targetPath: string) => {
    await shell.openPath(targetPath);
  });

  ipcMain.handle("system:show-in-folder", (_event, filePath: string) => {
    shell.showItemInFolder(filePath);
  });
}

app.setName("YTD Player");
if (!app.isPackaged) {
  app.setPath("userData", join(app.getPath("appData"), "YTD Player Dev"));
}
if (process.platform === "win32") {
  app.setAppUserModelId("com.ytdplayer.app");
}

app.on("open-file", (event, filePath) => {
  event.preventDefault();
  if (app.isReady()) {
    createPlayerWindow(filePath);
  } else {
    pendingOpenFile = filePath;
  }
});

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, commandLine) => {
    const mediaPath =
      process.platform === "win32"
        ? getMediaFileFromArgs(commandLine.slice(1))
        : null;
    createPlayerWindow(mediaPath ?? undefined);
  });

  void app.whenReady().then(() => {
    registerMediaProtocol();
    registerIpcHandlers();

    const startupMediaPath =
      pendingOpenFile ??
      (process.platform === "win32"
        ? getMediaFileFromArgs(process.argv.slice(1))
        : null);
    pendingOpenFile = null;

    createPlayerWindow(startupMediaPath ?? undefined);

    app.on("activate", () => {
      if (!playerWindow || playerWindow.isDestroyed()) {
        createPlayerWindow(currentPlayerMedia?.filePath);
      } else {
        playerWindow.show();
        playerWindow.focus();
      }
    });
  });
}

app.on("before-quit", () => {
  void runtime.dispose();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
