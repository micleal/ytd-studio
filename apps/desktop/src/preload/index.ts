import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppSettings,
  BinaryStatus,
  DownloadOptions,
  DownloadProgressEvent,
  VideoMetadata
} from '@yt-dlp-app/shared'

const api = {
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
  updateSettings: (partial: Partial<AppSettings>): Promise<AppSettings> =>
    ipcRenderer.invoke('settings:update', partial),

  checkBinaries: (): Promise<BinaryStatus> => ipcRenderer.invoke('system:check-binaries'),
  selectDirectory: (): Promise<string | null> => ipcRenderer.invoke('system:select-directory'),
  openPath: (targetPath: string): Promise<void> =>
    ipcRenderer.invoke('system:open-path', targetPath),
  showInFolder: (filePath: string): Promise<void> =>
    ipcRenderer.invoke('system:show-in-folder', filePath),
  readClipboard: (): Promise<string> => ipcRenderer.invoke('system:read-clipboard'),

  fetchMetadata: (url: string): Promise<VideoMetadata> =>
    ipcRenderer.invoke('ytdlp:fetch-metadata', url),
  startDownload: (payload: {
    id: string
    url: string
    options: DownloadOptions
  }): Promise<boolean> => ipcRenderer.invoke('ytdlp:start-download', payload),
  cancelDownload: (id: string): Promise<boolean> => ipcRenderer.invoke('ytdlp:cancel-download', id),

  onDownloadProgress: (callback: (event: DownloadProgressEvent) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: DownloadProgressEvent) => {
      callback(data)
    }
    ipcRenderer.on('ytdlp:progress', listener)
    return () => {
      ipcRenderer.removeListener('ytdlp:progress', listener)
    }
  }
}

contextBridge.exposeInMainWorld('api', api)

export type ElectronApi = typeof api
