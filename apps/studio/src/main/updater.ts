import { app } from "electron";
import { autoUpdater } from "electron-updater";

import type { UpdateState } from "@ytd/shared";

type StateListener = (state: UpdateState) => void;

const STARTUP_CHECK_DELAY_MS = 10_000;
const PERIODIC_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

export type UpdateChannel = "alpha" | "beta" | "release";

function getUpdateChannel(version: string): UpdateChannel {
  const prerelease = version.split("-")[1]?.toLowerCase();
  if (prerelease?.startsWith("alpha")) return "alpha";
  if (prerelease?.startsWith("beta")) return "beta";
  return "release";
}

let state: UpdateState = {
  status: "idle",
  currentVersion: app.getVersion(),
  availableVersion: null,
  downloadProgress: null,
  error: null,
};

let listener: StateListener | null = null;
let initialized = false;
let periodicTimer: ReturnType<typeof setInterval> | null = null;

function setState(patch: Partial<UpdateState>): void {
  state = { ...state, ...patch };
  listener?.(state);
}

export function getUpdateState(): UpdateState {
  return state;
}

export function initAutoUpdater(onStateChanged: StateListener): void {
  listener = onStateChanged;
  state = { ...state, currentVersion: app.getVersion() };

  if (initialized) return;
  initialized = true;

  if (!app.isPackaged) {
    return;
  }

  const channel = getUpdateChannel(app.getVersion());
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = channel !== "release";
  if (channel !== "release") {
    autoUpdater.channel = channel;
  }

  autoUpdater.on("checking-for-update", () => {
    setState({ status: "checking", error: null });
  });

  autoUpdater.on("update-available", (info) => {
    setState({
      status: "available",
      availableVersion: info.version,
      downloadProgress: null,
      error: null,
    });
  });

  autoUpdater.on("update-not-available", () => {
    setState({
      status: "not-available",
      availableVersion: null,
      downloadProgress: null,
      error: null,
    });
  });

  autoUpdater.on("download-progress", (progress) => {
    setState({
      status: "downloading",
      downloadProgress: Math.round(progress.percent),
      error: null,
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    setState({
      status: "downloaded",
      availableVersion: info.version,
      downloadProgress: 100,
      error: null,
    });
  });

  autoUpdater.on("error", (err) => {
    setState({
      status: "error",
      downloadProgress: null,
      error: err instanceof Error ? err.message : String(err),
    });
  });

  setTimeout(() => {
    void checkForUpdates();
  }, STARTUP_CHECK_DELAY_MS);

  periodicTimer = setInterval(() => {
    void checkForUpdates();
  }, PERIODIC_CHECK_INTERVAL_MS);
}

export function disposeAutoUpdater(): void {
  if (periodicTimer) {
    clearInterval(periodicTimer);
    periodicTimer = null;
  }
}

export async function checkForUpdates(): Promise<UpdateState> {
  if (!app.isPackaged) {
    setState({
      status: "not-available",
      availableVersion: null,
      downloadProgress: null,
      error: null,
    });
    return state;
  }

  try {
    setState({ status: "checking", error: null });
    await autoUpdater.checkForUpdates();
  } catch (err) {
    setState({
      status: "error",
      downloadProgress: null,
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return state;
}

export async function downloadUpdate(): Promise<UpdateState> {
  if (!app.isPackaged || state.status !== "available") {
    return state;
  }

  try {
    setState({ status: "downloading", downloadProgress: 0, error: null });
    await autoUpdater.downloadUpdate();
  } catch (err) {
    setState({
      status: "error",
      downloadProgress: null,
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return state;
}

export function quitAndInstallUpdate(): void {
  if (!app.isPackaged || state.status !== "downloaded") {
    return;
  }
  autoUpdater.quitAndInstall();
}
