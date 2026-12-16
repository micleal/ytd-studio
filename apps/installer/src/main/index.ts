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
import {
  InstallerService,
  makeInstallerServiceLive,
  type InstallOptions,
} from "./services/installer";

const getResourcesDir = (): string =>
  app.isPackaged ? process.resourcesPath : join(__dirname, "../../resources");

const InstallerServiceLive = makeInstallerServiceLive(getResourcesDir);
const AppLayer = Layer.mergeAll(InstallerServiceLive);
const runtime = ManagedRuntime.make(AppLayer);

let installerWindow: BrowserWindow | null = null;

function resolveAppIconPath(): string | undefined {
  const candidates = [
    join(__dirname, "../../resources/icon.png"),
    join(__dirname, "../../build/icon.png"),
  ];
  return candidates.find((candidate) => existsSync(candidate));
}

async function createInstallerWindow(): Promise<void> {
  if (installerWindow && !installerWindow.isDestroyed()) {
    if (installerWindow.isMinimized()) installerWindow.restore();
    installerWindow.show();
    installerWindow.focus();
    return;
  }

  const config = await runtime.runPromise(
    InstallerService.use((svc) => svc.getConfig),
  );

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
    title: `Instalador ${config.productName}`,
    ...(iconPath ? { icon: nativeImage.createFromPath(iconPath) } : {}),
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

  installerWindow.webContents.setWindowOpenHandler((details) => {
    void shell.openExternal(details.url);
    return { action: "deny" };
  });

  if (process.env["ELECTRON_RENDERER_URL"]) {
    void installerWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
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
}

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    void createInstallerWindow();
  });

  void app.whenReady().then(() => {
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
