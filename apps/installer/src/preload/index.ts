import { contextBridge, ipcRenderer } from "electron";
import { InstallOptions } from "../main/services/installer";

const api = {
  getAppTitle: () => ipcRenderer.invoke("app:get-title"),
  getInitData: () => ipcRenderer.invoke("installer:get-init-data"),
  pickDirectory: (currentPath: string) =>
    ipcRenderer.invoke("installer:pick-directory", currentPath),
  start: (options: InstallOptions) =>
    ipcRenderer.invoke("installer:start", options),
  minimizeWindow: (): Promise<void> => ipcRenderer.invoke("window:minimize"),
  closeWindow: (): Promise<void> => ipcRenderer.invoke("window:close"),
};

contextBridge.exposeInMainWorld("api", api);

export type ElectronApi = typeof api;
