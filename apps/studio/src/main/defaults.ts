import path from "node:path";

const DOWNLOAD_FOLDER = path.join(__dirname, "%USERPROFILE%", "Downloads");


const FONTS = {
  UI: {
    FONT_FAMILY: "Inter Variable",
    SIZE: 16
  },
  LOGS: {
    FONT_FAMILY: "Consolas",
    SIZE: 14
  }
}

const DOWNLOAD_OPTIONS = {
  METADATA: true,
  THUMBNAIL: true,
  SUBTITLE: true,
  SPONSOR_BLOCK: false,
  PLAYLIST: false,
};
