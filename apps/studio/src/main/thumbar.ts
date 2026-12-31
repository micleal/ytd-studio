import type { BrowserWindow, NativeImage } from "electron";

import { nativeImage, nativeTheme } from "electron";

import type {
  TaskbarMediaControlAction,
  TaskbarPlaybackState,
} from "@ytd/shared";

interface ThumbarIcons {
  previous: NativeImage;
  play: NativeImage;
  pause: NativeImage;
  next: NativeImage;
}

const ICON_SIZE = 32;
const SUPERSAMPLE = 4;

const iconCache = new Map<string, ThumbarIcons>();

function pointInTriangle(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
): boolean {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

function pointInRect(
  px: number,
  py: number,
  x: number,
  y: number,
  w: number,
  h: number,
): boolean {
  return px >= x && px <= x + w && py >= y && py <= y + h;
}

function renderIcon(
  rgb: readonly [number, number, number],
  hitTest: (x: number, y: number) => boolean,
): NativeImage {
  const buffer = Buffer.alloc(ICON_SIZE * ICON_SIZE * 4);
  const sampleCount = SUPERSAMPLE * SUPERSAMPLE;
  const [r, g, b] = rgb;

  for (let y = 0; y < ICON_SIZE; y += 1) {
    for (let x = 0; x < ICON_SIZE; x += 1) {
      let hits = 0;
      for (let sy = 0; sy < SUPERSAMPLE; sy += 1) {
        for (let sx = 0; sx < SUPERSAMPLE; sx += 1) {
          const px = x + (sx + 0.5) / SUPERSAMPLE;
          const py = y + (sy + 0.5) / SUPERSAMPLE;
          if (hitTest(px, py)) {
            hits += 1;
          }
        }
      }
      if (hits === 0) continue;
      const alpha = hits / sampleCount;
      const offset = (y * ICON_SIZE + x) * 4;
      // Electron's nativeImage.createFromBitmap expects premultiplied BGRA on Windows.
      buffer[offset] = Math.round(b * alpha);
      buffer[offset + 1] = Math.round(g * alpha);
      buffer[offset + 2] = Math.round(r * alpha);
      buffer[offset + 3] = Math.round(255 * alpha);
    }
  }

  return nativeImage.createFromBitmap(buffer, {
    width: ICON_SIZE,
    height: ICON_SIZE,
  });
}

function getThumbarIcons(): ThumbarIcons {
  const isDark = nativeTheme.shouldUseDarkColors;
  const key = isDark ? "dark" : "light";
  const cached = iconCache.get(key);
  if (cached) return cached;

  const rgb: readonly [number, number, number] = isDark
    ? [0xfa, 0xfa, 0xfa]
    : [0x18, 0x18, 0x1b];

  const icons: ThumbarIcons = {
    previous: renderIcon(
      rgb,
      (x, y) =>
        pointInRect(x, y, 7, 7, 3, 18) ||
        pointInTriangle(x, y, 11, 16, 25, 7, 25, 25),
    ),
    play: renderIcon(rgb, (x, y) =>
      pointInTriangle(x, y, 10, 6, 26, 16, 10, 26),
    ),
    pause: renderIcon(
      rgb,
      (x, y) =>
        pointInRect(x, y, 8, 7, 5, 18) || pointInRect(x, y, 19, 7, 5, 18),
    ),
    next: renderIcon(
      rgb,
      (x, y) =>
        pointInRect(x, y, 22, 7, 3, 18) ||
        pointInTriangle(x, y, 7, 7, 21, 16, 7, 25),
    ),
  };

  iconCache.set(key, icons);
  return icons;
}

function sendControlAction(
  win: BrowserWindow,
  action: TaskbarMediaControlAction,
): void {
  if (!win.isDestroyed()) {
    win.webContents.send("player:media-control", action);
  }
}

export function applyPlayerThumbarButtons(
  win: BrowserWindow,
  playback: TaskbarPlaybackState,
): void {
  if (process.platform !== "win32" || win.isDestroyed()) return;

  const icons = getThumbarIcons();
  // Windows ITaskbarList3 fixes the button count after the first call,
  // so keep 3 slots and hide them instead of passing an empty array.
  const hidden = !playback.hasMedia;

  win.setThumbarButtons([
    {
      tooltip: "Previous",
      icon: icons.previous,
      flags: hidden
        ? ["hidden"]
        : playback.hasPrevious
          ? []
          : ["disabled"],
      click: () => sendControlAction(win, "previous"),
    },
    {
      tooltip: playback.isPlaying ? "Pause" : "Play",
      icon: playback.isPlaying ? icons.pause : icons.play,
      flags: hidden ? ["hidden"] : [],
      click: () => sendControlAction(win, "toggle-play"),
    },
    {
      tooltip: "Next",
      icon: icons.next,
      flags: hidden ? ["hidden"] : playback.hasNext ? [] : ["disabled"],
      click: () => sendControlAction(win, "next"),
    },
  ]);
}
