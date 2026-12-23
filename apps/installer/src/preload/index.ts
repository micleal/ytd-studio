import { contextBridge, ipcRenderer } from "electron";
import type { InstallerInitData, InstallOptions, InstallProgress } from "./types";

const api = {
  getAppTitle: (): Promise<string> => ipcRenderer.invoke("app:get-title"),
  getInitData: (): Promise<InstallerInitData> => ipcRenderer.invoke("installer:get-init-data"),
  pickDirectory: (currentPath: string): Promise<string | null> =>
    ipcRenderer.invoke("installer:pick-directory", currentPath),
  isAppRunning: (): Promise<boolean> =>
    ipcRenderer.invoke("installer:is-app-running"),
  closeRunningApp: (): Promise<void> =>
    ipcRenderer.invoke("installer:close-app"),
  start: (options: InstallOptions): Promise<void> =>
    ipcRenderer.invoke("installer:start", options),
  launchApp: (installDir: string): Promise<void> =>
    ipcRenderer.invoke("installer:launch-app", installDir),
  onProgress: (callback: (progress: InstallProgress) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: InstallProgress) => {
      callback(progress);
    };
    ipcRenderer.on("installer:progress", listener);
    return () => {
      ipcRenderer.removeListener("installer:progress", listener);
    };
  },
  minimizeWindow: (): Promise<void> => ipcRenderer.invoke("window:minimize"),
  closeWindow: (): Promise<void> => ipcRenderer.invoke("window:close"),
};

contextBridge.exposeInMainWorld("api", api);

export type ElectronApi = typeof api;
