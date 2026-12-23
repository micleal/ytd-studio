import path from "node:path";

export const DOWNLOAD_FOLDER = "downloads";
export const THEME = "light";
export const CLOSE_TO_TASKBAR = false;
export const START_MINIMIZED = false;
export const LAUCH_AT_STARTUP = false;

const FONTS = {
  UI: {
    FONT_FAMILY: "Inter Variable",
    SIZE: 16,
  },
  LOGS: {
    FONT_FAMILY: "Consolas",
    SIZE: 14,
  },
};

const DOWNLOAD_OPTIONS = {
  METADATA: true,
  THUMBNAIL: true,
  SUBTITLE: true,
  SPONSOR_BLOCK: false,
  PLAYLIST: false,
};
