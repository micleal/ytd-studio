import { app } from "electron";
import { autoUpdater } from "electron-updater";

import type { UpdateChannel, UpdateState } from "@ytd/shared";

type StateListener = (state: UpdateState) => void;

const STARTUP_CHECK_DELAY_MS = 10_000;
const PERIODIC_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
const PROGRESS_THROTTLE_MS = 250;
const RELEASES_API_URL =
  "https://api.github.com/repos/micleal/ytd-studio/releases?per_page=20";

interface GitHubReleaseSummary {
  tag_name?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: Array<{ name?: string }>;
}

function getChannelAssetName(channel: UpdateChannel): string {
  return channel === "release" ? "latest.yml" : `${channel}.yml`;
}

function matchesReleaseChannel(
  release: GitHubReleaseSummary,
  channel: UpdateChannel,
): boolean {
  if (release.draft || !release.tag_name) return false;
  const tagChannel = inferUpdateChannel(release.tag_name);
  if (channel === "release") {
    return !release.prerelease && tagChannel === "release";
  }
  if (channel === "beta") {
    return tagChannel === "beta" || tagChannel === "release";
  }
  return (
    tagChannel === "alpha" || tagChannel === "beta" || tagChannel === "release"
  );
}

async function hasPublishedReleaseForChannel(
  channel: UpdateChannel,
): Promise<boolean> {
  const response = await fetch(RELEASES_API_URL, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!response.ok) return true;

  const releases = (await response.json()) as unknown;
  if (!Array.isArray(releases)) return true;

  const assetName = getChannelAssetName(channel);
  return releases.some((entry) => {
    const release = entry as GitHubReleaseSummary;
    if (!matchesReleaseChannel(release, channel)) return false;
    return (
      Array.isArray(release.assets) &&
      release.assets.some((asset) => asset.name === assetName)
    );
  });
}

export function inferUpdateChannel(version: string): UpdateChannel {
  const prerelease = version.split("-")[1]?.toLowerCase();
  if (prerelease?.startsWith("alpha")) return "alpha";
  if (prerelease?.startsWith("beta")) return "beta";
  return "release";
}

function applyChannelConfig(channel: UpdateChannel): void {
  autoUpdater.channel = channel === "release" ? "latest" : channel;
  autoUpdater.allowPrerelease = channel !== "release";
}

let state: UpdateState = {
  status: "idle",
  currentVersion: app.getVersion(),
  channel: inferUpdateChannel(app.getVersion()),
  availableVersion: null,
  downloadProgress: null,
  downloadedBytes: null,
  totalBytes: null,
  lastCheckedAt: null,
  error: null,
};

let listener: StateListener | null = null;
let initialized = false;
let startupTimer: ReturnType<typeof setTimeout> | null = null;
let periodicTimer: ReturnType<typeof setInterval> | null = null;
let activeCheckPromise: Promise<UpdateState> | null = null;
let activeCheckChannel: UpdateChannel | null = null;
let activeCheckToken = 0;
let lastProgressEmitAt = 0;
let lastProgressPercent = -1;

function setState(patch: Partial<UpdateState>): void {
  state = { ...state, ...patch };
  listener?.(state);
}

function toErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function getUpdateState(): UpdateState {
  return state;
}

export function initAutoUpdater(
  onStateChanged: StateListener,
  initialChannel?: UpdateChannel,
): void {
  listener = onStateChanged;
  const channel = initialChannel ?? inferUpdateChannel(app.getVersion());
  state = { ...state, currentVersion: app.getVersion(), channel };

  if (initialized) return;
  initialized = true;

  if (!app.isPackaged) {
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  applyChannelConfig(channel);

  autoUpdater.on("checking-for-update", () => {
    setState({ status: "checking", error: null });
  });

  autoUpdater.on("update-available", (info) => {
    lastProgressEmitAt = 0;
    lastProgressPercent = -1;
    setState({
      status: "available",
      availableVersion: info.version,
      downloadProgress: 0,
      downloadedBytes: 0,
      totalBytes: null,
      lastCheckedAt: Date.now(),
      error: null,
    });
  });

  autoUpdater.on("update-not-available", () => {
    setState({
      status: "not-available",
      availableVersion: null,
      downloadProgress: null,
      downloadedBytes: null,
      totalBytes: null,
      lastCheckedAt: Date.now(),
      error: null,
    });
  });

  autoUpdater.on("download-progress", (progress) => {
    const percent = Math.round(progress.percent);
    const now = Date.now();
    const isBoundary = percent === 0 || percent === 100;
    if (
      !isBoundary &&
      percent === lastProgressPercent &&
      now - lastProgressEmitAt < PROGRESS_THROTTLE_MS
    ) {
      return;
    }
    lastProgressPercent = percent;
    lastProgressEmitAt = now;
    setState({
      status: "downloading",
      downloadProgress: percent,
      downloadedBytes: progress.transferred,
      totalBytes: progress.total,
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
    const isCheckPhase = state.status === "checking";
    setState({
      status: "error",
      ...(isCheckPhase ? { availableVersion: null } : {}),
      downloadProgress: null,
      downloadedBytes: null,
      totalBytes: null,
      error: toErrorMessage(err),
    });
  });

  startupTimer = setTimeout(() => {
    startupTimer = null;
    void checkForUpdates();
  }, STARTUP_CHECK_DELAY_MS);

  periodicTimer = setInterval(() => {
    void checkForUpdates();
  }, PERIODIC_CHECK_INTERVAL_MS);
}

export function disposeAutoUpdater(): void {
  if (startupTimer) {
    clearTimeout(startupTimer);
    startupTimer = null;
  }
  if (periodicTimer) {
    clearInterval(periodicTimer);
    periodicTimer = null;
  }
}

export async function setUpdateChannel(
  channel: UpdateChannel,
): Promise<UpdateState> {
  if (channel === state.channel) {
    return state;
  }

  if (app.isPackaged) {
    applyChannelConfig(channel);
  }

  setState({
    channel,
    status: "idle",
    availableVersion: null,
    downloadProgress: null,
    downloadedBytes: null,
    totalBytes: null,
    lastCheckedAt: null,
    error: null,
  });

  return checkForUpdates();
}

export async function checkForUpdates(): Promise<UpdateState> {
  if (activeCheckPromise && activeCheckChannel === state.channel) {
    return activeCheckPromise;
  }

  if (!app.isPackaged) {
    setState({
      status: "not-available",
      availableVersion: null,
      downloadProgress: null,
      downloadedBytes: null,
      totalBytes: null,
      lastCheckedAt: Date.now(),
      error: null,
    });
    return state;
  }

  const checkChannel = state.channel;
  const checkToken = ++activeCheckToken;
  activeCheckChannel = checkChannel;
  const run = (async () => {
    try {
      setState({ status: "checking", error: null });
      const hasPublishedRelease =
        await hasPublishedReleaseForChannel(checkChannel);
      if (state.channel !== checkChannel) {
        return state;
      }
      if (!hasPublishedRelease) {
        setState({
          status: "not-available",
          availableVersion: null,
          downloadProgress: null,
          downloadedBytes: null,
          totalBytes: null,
          lastCheckedAt: Date.now(),
          error: null,
        });
        return state;
      }
      await autoUpdater.checkForUpdates();
    } catch (err) {
      if (state.channel === checkChannel) {
        setState({
          status: "error",
          availableVersion: null,
          downloadProgress: null,
          downloadedBytes: null,
          totalBytes: null,
          error: toErrorMessage(err),
        });
      }
    } finally {
      if (activeCheckToken === checkToken) {
        activeCheckPromise = null;
        activeCheckChannel = null;
      }
    }
    return state;
  })();

  activeCheckPromise = run;
  return run;
}

export async function downloadUpdate(): Promise<UpdateState> {
  const canDownload =
    state.status === "available" ||
    (state.status === "error" && state.availableVersion !== null);
  if (!app.isPackaged || !canDownload) {
    return state;
  }

  lastProgressEmitAt = 0;
  lastProgressPercent = -1;
  try {
    setState({
      status: "downloading",
      downloadProgress: 0,
      downloadedBytes: 0,
      totalBytes: null,
      error: null,
    });
    await autoUpdater.downloadUpdate();
  } catch (err) {
    setState({
      status: "error",
      downloadProgress: null,
      downloadedBytes: null,
      totalBytes: null,
      error: toErrorMessage(err),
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
