import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  nativeImage,
  shell,
} from "electron";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Effect, Layer, ManagedRuntime } from "effect";
import { InstallerService, makeInstallerServiceLive } from './services/installer';
import type { InstallOptions } from './services/installer';
import { env } from "../../env";

const getResourcesDir = (): string =>
  app.isPackaged ? process.resourcesPath : join(__dirname, "../../resources");

const InstallerServiceLive = makeInstallerServiceLive(getResourcesDir);
const AppLayer = Layer.mergeAll(InstallerServiceLive);
const runtime = ManagedRuntime.make(AppLayer);

const IS_DEV = !app.isPackaged;
let appTitle = IS_DEV ? "YTD Installer [DEV]" : "YTD Installer";

let installerWindow: BrowserWindow | null = null;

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

async function createInstallerWindow(): Promise<void> {
  if (installerWindow && !installerWindow.isDestroyed()) {
    if (installerWindow.isMinimized()) installerWindow.restore();
    installerWindow.show();
    installerWindow.focus();
    return;
  }

  const iconPath = resolveAppIconPath();

  installerWindow = new BrowserWindow({
    width: 680,
    height: 460,
    resizable: false,
    minimizable: true,
    maximizable: false,
    show: false,
    titleBarStyle: "hidden",
    autoHideMenuBar: true,
    backgroundColor: "#09090b",
    title: appTitle,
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

  installerWindow.setMenuBarVisibility(false);

  installerWindow.on("ready-to-show", () => {
    installerWindow?.show();
  });

  installerWindow.on("closed", () => {
    installerWindow = null;
  });

  installerWindow.webContents.on("render-process-gone", (_event, details) => {
    dialog.showErrorBox(
      "Installer UI Stopped",
      `The installer renderer exited unexpectedly.\nReason: ${details.reason}\nExit code: ${details.exitCode}`,
    );
  });

  installerWindow.webContents.on("did-fail-load", (_event, code, desc) => {
    dialog.showErrorBox(
      "Installer Load Error",
      `Failed to load installer UI (${code}): ${desc}`,
    );
  });

  installerWindow.webContents.setWindowOpenHandler((details) => {
    void shell.openExternal(details.url);
    return { action: "deny" };
  });

  if (env.ELECTRON_RENDERER_URL) {
    void installerWindow.loadURL(env.ELECTRON_RENDERER_URL);
  } else {
    void installerWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle("window:minimize", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? installerWindow;
    win?.minimize();
  });

  ipcMain.handle("window:close", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? installerWindow;
    win?.close();
  });

  ipcMain.handle("installer:get-init-data", () =>
    runtime.runPromise(
      Effect.gen(function* () {
        const svc = yield* InstallerService;
        const config = yield* svc.getConfig;
        const defaultPaths = yield* svc.getDefaultPaths;
        return { config, defaultPaths };
      }),
    ),
  );

  ipcMain.handle(
    "installer:pick-directory",
    async (event, currentPath: string): Promise<string | null> => {
      const win =
        BrowserWindow.fromWebContents(event.sender) ?? installerWindow;
      const options: Electron.OpenDialogOptions = {
        title: "Selecionar Pasta de Instalação",
        defaultPath: currentPath,
        properties: ["openDirectory", "createDirectory"],
      };
      const result = win
        ? await dialog.showOpenDialog(win, options)
        : await dialog.showOpenDialog(options);

      return result.canceled ? null : (result.filePaths[0] ?? null);
    },
  );

  ipcMain.handle("installer:is-app-running", () =>
    runtime.runPromise(InstallerService.use((svc) => svc.isAppRunning)),
  );

  ipcMain.handle("installer:close-app", () =>
    runtime.runPromise(InstallerService.use((svc) => svc.closeRunningApp)),
  );

  ipcMain.handle(
    "installer:start",
    async (event, options: InstallOptions): Promise<void> => {
      await runtime.runPromise(
        InstallerService.use((svc) =>
          svc.runInstall(options, (progress) => {
            if (!event.sender.isDestroyed()) {
              event.sender.send("installer:progress", progress);
            }
          }),
        ),
      );
    },
  );

  ipcMain.handle(
    "installer:launch-app",
    async (_event, installDir: string): Promise<void> => {
      await runtime.runPromise(
        InstallerService.use((svc) => svc.launchInstalledApp(installDir)),
      );
      app.quit();
    },
  );

  ipcMain.handle("app:get-title", (_event) => {
    return appTitle;
  });
}

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    void createInstallerWindow();
  });

  void app.whenReady().then(async () => {
    const config = await runtime.runPromise(
      Effect.gen(function* () {
        const svc = yield* InstallerService;
        return yield* svc.getConfig;
      }),
    );
    appTitle = IS_DEV
      ? `${config.productName} Installer [DEV]`
      : `${config.productName} Installer`;
    registerIpcHandlers();
    void createInstallerWindow();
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
