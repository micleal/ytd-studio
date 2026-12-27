import { contextBridge, ipcRenderer } from "electron";

import type {
  MediaPayload,
  PlayerMediaPayload,
  PlayerMediaPlaylist,
  PlayerMediaState,
  PlayerPreferences,
  PlayerSettings,
  PlayerSubtitleTrack,
  PlayerWindowApi,
  TaskbarProgressMode,
  WindowState,
} from "@ytd/shared";

const api = {
  getWindowState: (): Promise<WindowState> =>
    ipcRenderer.invoke("window:get-state"),
  minimizeWindow: (): Promise<void> => ipcRenderer.invoke("window:minimize"),
  toggleMaximizeWindow: (): Promise<void> =>
    ipcRenderer.invoke("window:toggle-maximize"),
  closeWindow: (): Promise<void> => ipcRenderer.invoke("window:close"),
  setTaskbarProgress: (
    progress: number,
    mode?: TaskbarProgressMode,
  ): Promise<void> =>
    ipcRenderer.invoke("window:set-progress-bar", progress, mode),
  onWindowStateChange: (
    callback: (state: { isMaximized: boolean; isFullScreen: boolean }) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      state: { isMaximized: boolean; isFullScreen: boolean },
    ) => {
      callback(state);
    };
    ipcRenderer.on("window:state-change", listener);
    return () => {
      ipcRenderer.removeListener("window:state-change", listener);
    };
  },

  runPlayer: (media: string | PlayerMediaPayload): Promise<void> =>
    ipcRenderer.invoke("player:start", media),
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

  getSettings: (): Promise<PlayerSettings> =>
    ipcRenderer.invoke("settings:get"),
  updateSettings: (
    partial: Partial<PlayerPreferences>,
  ): Promise<PlayerSettings> => ipcRenderer.invoke("settings:update", partial),
  onSettingsChanged: (
    callback: (settings: PlayerSettings) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      settings: PlayerSettings,
    ) => {
      callback(settings);
    };
    ipcRenderer.on("settings:changed", listener);
    return () => {
      ipcRenderer.removeListener("settings:changed", listener);
    };
  },

  openPath: (targetPath: string): Promise<void> =>
    ipcRenderer.invoke("system:open-path", targetPath),
  showInFolder: (filePath: string): Promise<void> =>
    ipcRenderer.invoke("system:show-in-folder", filePath),
} satisfies PlayerWindowApi & Record<string, unknown>;

contextBridge.exposeInMainWorld("api", api);

export type ElectronApi = typeof api;
