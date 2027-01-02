import { contextBridge, ipcRenderer } from "electron";

import type {
  AppSettings,
  BinaryStatus,
  DownloadItem,
  DownloadProgressEvent,
  PlayerMediaPayload,
  PlayerMediaState,
  PlayerSubtitleTrack,
  StartDownloadPayload,
  VideoMetadata,
  MediaPayload,
  PlayerMediaPlaylist,
  TaskbarMediaControlAction,
  TaskbarPlaybackState,
  TaskbarProgressMode,
  UpdateState,
  DeleteFrom,
} from "@ytd/shared";
import type { MediaLibraryFolder, MediaLibraryItem } from "@ytd/shared/node";

export type MenuAction =
  | "about"
  | "hide"
  | "hideOthers"
  | "unhide"
  | "quit"
  | "close"
  | "undo"
  | "redo"
  | "cut"
  | "copy"
  | "paste"
  | "pasteAndMatchStyle"
  | "delete"
  | "selectAll"
  | "reload"
  | "forceReload"
  | "toggleDevTools"
  | "resetZoom"
  | "zoomIn"
  | "zoomOut"
  | "toggleFullScreen"
  | "minimize"
  | "zoom"
  | "front"
  | "learnMore"
  | "documentation"
  | "communityDiscussions"
  | "searchIssues";

export interface WindowState {
  isMaximized: boolean;
  isFullScreen: boolean;
  platform: NodeJS.Platform;
}

export interface AboutInfo {
  name: string;
  appVersion: string;
  electronVersion: string;
  chromiumVersion: string;
  v8Version: string;
}

export interface DownloadQueueProgress {
  batches: { id: string; itemIds: string[] }[];
  items: DownloadItem[];
}

export interface EditableSubtitlePayload {
  name: string;
  language: string;
  content: string;
  source?: "sidecar" | "embedded";
  streamIndex?: number;
  editable?: boolean;
}

const api = {
  getRemoteServerStatus: (): Promise<{
    running: boolean;
    host?: string;
    port?: number;
  }> => ipcRenderer.invoke("remote:get-status"),
  onRemoteServerStatus: (
    callback: (status: {
      running: boolean;
      host?: string;
      port?: number;
    }) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      status: { running: boolean; host?: string; port?: number },
    ) => callback(status);
    ipcRenderer.on("remote:status-updated", listener);
    return () => ipcRenderer.removeListener("remote:status-updated", listener);
  },
  getRemoteDevices: (): Promise<
    Array<{
      id: string;
      name: string;
      address: string;
      userAgent: string;
      lastSeenAt: number;
      connected: boolean;
    }>
  > => ipcRenderer.invoke("remote:get-devices"),
  revokeRemoteDevice: (id: string): Promise<boolean> =>
    ipcRenderer.invoke("remote:revoke-device", id),
  revokeAllRemoteDevices: (): Promise<void> =>
    ipcRenderer.invoke("remote:revoke-all-devices"),
  getRemotePairing: (): Promise<{
    host: string;
    port: number;
    token: string;
  }> => ipcRenderer.invoke("remote:get-pairing"),
  getAboutInfo: (): Promise<AboutInfo> =>
    ipcRenderer.invoke("app:get-about-info"),
  restartApp: (): Promise<void> => ipcRenderer.invoke("app:restart"),
  getUpdateState: (): Promise<UpdateState> =>
    ipcRenderer.invoke("updater:get-state"),
  checkForUpdates: (): Promise<UpdateState> =>
    ipcRenderer.invoke("updater:check"),
  downloadUpdate: (): Promise<UpdateState> =>
    ipcRenderer.invoke("updater:download"),
  installUpdate: (): Promise<void> => ipcRenderer.invoke("updater:install"),
  onUpdateStateChanged: (
    callback: (state: UpdateState) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      state: UpdateState,
    ) => {
      callback(state);
    };
    ipcRenderer.on("updater:state-changed", listener);
    return () => {
      ipcRenderer.removeListener("updater:state-changed", listener);
    };
  },
  openMetadataEditor: (filePath: string): Promise<void> =>
    ipcRenderer.invoke("metadata-editor:open", filePath),
  getEditableMetadata: (
    filePath: string,
  ): Promise<{
    tags: Record<string, string>;
    subtitles: EditableSubtitlePayload[];
  }> => ipcRenderer.invoke("metadata-editor:get", filePath),
  saveEditableMetadata: (
    filePath: string,
    tags: Record<string, string>,
    subtitles: EditableSubtitlePayload[],
    embedSubtitles: boolean,
  ): Promise<void> =>
    ipcRenderer.invoke(
      "metadata-editor:save",
      filePath,
      tags,
      subtitles,
      embedSubtitles,
    ),
  onMetadataEditorFileChanged: (
    callback: (filePath: string) => void,
  ): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, filePath: string) =>
      callback(filePath);
    ipcRenderer.on("metadata-editor:file-changed", listener);
    return () =>
      ipcRenderer.removeListener("metadata-editor:file-changed", listener);
  },
  getWindowState: (): Promise<WindowState> =>
    ipcRenderer.invoke("window:get-state"),
  minimizeWindow: (): Promise<void> => ipcRenderer.invoke("window:minimize"),
  toggleMaximizeWindow: (): Promise<void> =>
    ipcRenderer.invoke("window:toggle-maximize"),
  closeWindow: (): Promise<void> => ipcRenderer.invoke("window:close"),
  setTitleBarOverlay: (options: {
    color?: string;
    symbolColor?: string;
  }): Promise<void> =>
    ipcRenderer.invoke("window:set-title-bar-overlay", options),
  setTaskbarProgress: (
    progress: number,
    mode?: TaskbarProgressMode,
  ): Promise<void> =>
    ipcRenderer.invoke("window:set-progress-bar", progress, mode),
  setTaskbarPlaybackState: (state: TaskbarPlaybackState): Promise<void> =>
    ipcRenderer.invoke("player:set-taskbar-playback-state", state),
  onTaskbarMediaControl: (
    callback: (action: TaskbarMediaControlAction) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      action: TaskbarMediaControlAction,
    ) => {
      callback(action);
    };
    ipcRenderer.on("player:media-control", listener);
    return () => {
      ipcRenderer.removeListener("player:media-control", listener);
    };
  },
  onWindowStateChange: (
    callback: (state: {
      isMaximized: boolean;
      isFullScreen: boolean;
      isMoving?: boolean;
    }) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      state: {
        isMaximized: boolean;
        isFullScreen: boolean;
        isMoving?: boolean;
      },
    ) => {
      callback(state);
    };
    ipcRenderer.on("window:state-change", listener);
    return () => {
      ipcRenderer.removeListener("window:state-change", listener);
    };
  },
  runMenuAction: (action: MenuAction): Promise<void> =>
    ipcRenderer.invoke("menu:action", action),

  runPlayer: (
    media: string | PlayerMediaPayload,
    options?: { newWindow?: boolean },
  ): Promise<void> => ipcRenderer.invoke("player:start", media, options),
  openPlayer: (): Promise<void> => ipcRenderer.invoke("player:open"),
  pickPlayerMedia: (): Promise<string | null> =>
    ipcRenderer.invoke("player:pick-media"),
  getPlayerMedia: (): Promise<PlayerMediaState | null> =>
    ipcRenderer.invoke("player:get-media"),
  getPlayerSubtitles: (filePath: string): Promise<PlayerSubtitleTrack[]> =>
    ipcRenderer.invoke("player:get-subtitles", filePath),
  getPlayerSubtitleContent: (trackId: string): Promise<string | null> =>
    ipcRenderer.invoke("player:get-subtitle-content", trackId),
  getPlayerLyrics: (filePath: string): Promise<string | null> =>
    ipcRenderer.invoke("player:get-lyrics", filePath),
  pickPlayerSubtitle: (): Promise<PlayerSubtitleTrack | null> =>
    ipcRenderer.invoke("player:pick-subtitle"),
  onPlayerMediaChanged: (
    callback: (media: PlayerMediaState) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      media: PlayerMediaState,
    ) => {
      callback(media);
    };
    ipcRenderer.on("player:media-changed", listener);
    return () => {
      ipcRenderer.removeListener("player:media-changed", listener);
    };
  },
  switchPlayerMedia: (media: string | PlayerMediaPayload): Promise<void> =>
    ipcRenderer.invoke("player:switch-media", media),
  pickPlayerPlaylistMedia: (): Promise<MediaPayload[]> =>
    ipcRenderer.invoke("player:pick-playlist-media"),
  getPlayerMediaPlaylist: (
    filePath: string,
  ): Promise<PlayerMediaPlaylist | null> =>
    ipcRenderer.invoke("player:get-media-playlist", filePath),
  getPlayerPlaylists: (): Promise<PlayerMediaPlaylist[]> =>
    ipcRenderer.invoke("player:get-playlists"),
  savePlayerMediaPlaylist: (
    playlist: PlayerMediaPlaylist,
  ): Promise<PlayerMediaPlaylist> =>
    ipcRenderer.invoke("player:save-media-playlist", playlist),
  deletePlayerMediaPlaylist: (id: string): Promise<void> =>
    ipcRenderer.invoke("player:delete-media-playlist", id),
  onPlayerPlaylistsUpdated: (
    callback: (playlists: PlayerMediaPlaylist[]) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      playlists: PlayerMediaPlaylist[],
    ) => {
      callback(playlists);
    };
    ipcRenderer.on("player:playlists-updated", listener);
    return () => {
      ipcRenderer.removeListener("player:playlists-updated", listener);
    };
  },

  getLibraryFolders: (): Promise<MediaLibraryFolder[]> =>
    ipcRenderer.invoke("library:get-folders"),
  addLibraryFolder: (folderPath: string): Promise<MediaLibraryFolder[]> =>
    ipcRenderer.invoke("library:add-folder", folderPath),
  removeLibraryFolder: (folderPath: string): Promise<MediaLibraryFolder[]> =>
    ipcRenderer.invoke("library:remove-folder", folderPath),
  scanLibrary: (options?: {
    skipCloudCheck?: boolean;
  }): Promise<MediaLibraryItem[]> =>
    ipcRenderer.invoke("library:scan", options),
  onLibraryChanged: (callback: () => void): (() => void) => {
    const listener = () => {
      callback();
    };
    ipcRenderer.on("library:changed", listener);
    return () => {
      ipcRenderer.removeListener("library:changed", listener);
    };
  },

  getTrayDownloads: (): Promise<DownloadItem[]> =>
    ipcRenderer.invoke("tray:get-downloads"),
  onTrayDownloadsUpdated: (
    callback: (items: DownloadItem[]) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      items: DownloadItem[],
    ) => {
      callback(items);
    };
    ipcRenderer.on("tray:downloads-updated", listener);
    return () => {
      ipcRenderer.removeListener("tray:downloads-updated", listener);
    };
  },
  hideTrayWindow: (): Promise<void> => ipcRenderer.invoke("tray:hide"),
  openMainWindow: (): Promise<void> => ipcRenderer.invoke("tray:open-window"),
  openSettingsFromTray: (): Promise<void> =>
    ipcRenderer.invoke("tray:open-settings"),
  quitApp: (): Promise<void> => ipcRenderer.invoke("tray:quit-app"),

  onOpenSettings: (callback: () => void): (() => void) => {
    const listener = () => {
      callback();
    };
    ipcRenderer.on("app:open-settings", listener);
    return () => {
      ipcRenderer.removeListener("app:open-settings", listener);
    };
  },

  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke("settings:get"),
  getStartupGraphicsSettings: (): Promise<{
    hardwareAcceleration: boolean;
    directCompositionOverlays: boolean;
  }> => ipcRenderer.invoke("settings:get-startup-graphics"),
  updateSettings: (partial: Partial<AppSettings>): Promise<AppSettings> =>
    ipcRenderer.invoke("settings:update", partial),
  resetSettings: (): Promise<AppSettings> =>
    ipcRenderer.invoke("settings:reset"),
  onSettingsChanged: (
    callback: (settings: AppSettings) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      settings: AppSettings,
    ) => {
      callback(settings);
    };
    ipcRenderer.on("settings:changed", listener);
    return () => {
      ipcRenderer.removeListener("settings:changed", listener);
    };
  },

  getHistory: (): Promise<DownloadItem[]> => ipcRenderer.invoke("history:get"),
  saveHistory: (items: DownloadItem[]): Promise<void> =>
    ipcRenderer.invoke("history:save", items),
  getSavedQueue: (): Promise<DownloadItem[]> =>
    ipcRenderer.invoke("saved-queue:get"),
  saveSavedQueue: (items: DownloadItem[]): Promise<void> =>
    ipcRenderer.invoke("saved-queue:save", items),
  onSavedQueueUpdated: (
    callback: (items: DownloadItem[]) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      items: DownloadItem[],
    ) => {
      callback(items);
    };
    ipcRenderer.on("saved-queue:updated", listener);
    return () => ipcRenderer.removeListener("saved-queue:updated", listener);
  },
  getQueueProgress: (): Promise<DownloadQueueProgress> =>
    ipcRenderer.invoke("download-queue-progress:get"),
  saveQueueProgress: (snapshot: DownloadQueueProgress): Promise<void> =>
    ipcRenderer.invoke("download-queue-progress:save", snapshot),
  clearHistory: (): Promise<void> => ipcRenderer.invoke("history:clear"),

  checkBinaries: (): Promise<BinaryStatus> =>
    ipcRenderer.invoke("system:check-binaries"),
  selectDirectory: (actualOutputDir?: string): Promise<string | null> =>
    ipcRenderer.invoke("system:select-directory", actualOutputDir),
  openPath: (targetPath: string): Promise<void> =>
    ipcRenderer.invoke("system:open-path", targetPath),
  openStudio: (): Promise<void> => ipcRenderer.invoke("system:open-studio"),
  showInFolder: (filePath: string): Promise<void> =>
    ipcRenderer.invoke("system:show-in-folder", filePath),
  readClipboard: (): Promise<string> =>
    ipcRenderer.invoke("system:read-clipboard"),

  fetchMetadata: (url: string): Promise<VideoMetadata> =>
    ipcRenderer.invoke("ytdlp:fetch-metadata", url),
  startDownload: (payload: StartDownloadPayload): Promise<boolean> =>
    ipcRenderer.invoke("ytdlp:start-download", payload),
  cancelDownload: (id: string): Promise<boolean> =>
    ipcRenderer.invoke("ytdlp:cancel-download", id),
  retryDownload: (id: string): Promise<boolean> =>
    ipcRenderer.invoke("downloads:retry", id),
  removeDownload: (id: string): Promise<void> =>
    ipcRenderer.invoke("downloads:remove", id),
  clearFinishedDownloads: (): Promise<void> =>
    ipcRenderer.invoke("downloads:clear-finished"),
  setDownloadHidden: (id: string, hidden: boolean): Promise<void> =>
    ipcRenderer.invoke("downloads:set-hidden", id, hidden),
  onDownloadStarted: (callback: (item: DownloadItem) => void): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      item: DownloadItem,
    ) => {
      callback(item);
    };
    ipcRenderer.on("downloads:started", listener);
    return () => {
      ipcRenderer.removeListener("downloads:started", listener);
    };
  },

  onDownloadReset: (callback: (id: string) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, id: string) => {
      callback(id);
    };
    ipcRenderer.on("downloads:reset", listener);
    return () => {
      ipcRenderer.removeListener("downloads:reset", listener);
    };
  },

  onDownloadProgress: (
    callback: (event: DownloadProgressEvent) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      data: DownloadProgressEvent,
    ) => {
      callback(data);
    };
    ipcRenderer.on("ytdlp:progress", listener);
    return () => {
      ipcRenderer.removeListener("ytdlp:progress", listener);
    };
  },
  deleteLibraryItem: (path: string, from: DeleteFrom): Promise<boolean> =>
    ipcRenderer.invoke("library:delete-item", path, from),
};

contextBridge.exposeInMainWorld("api", api);

export type ElectronApi = typeof api;
