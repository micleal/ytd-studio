import { useCallback, useEffect, useState } from "react";

import type { UpdateChannel, UpdateState } from "@ytd/shared";

import { isActiveDownloadStatus } from "@/lib/utils";

export const UPDATE_CHANNEL_LABELS: Record<UpdateChannel, string> = {
  release: "Release",
  beta: "Beta",
  alpha: "Alpha",
};

export function formatUpdateChannel(channel: UpdateChannel): string {
  return UPDATE_CHANNEL_LABELS[channel];
}

export function formatLastChecked(timestamp: number | null): string | null {
  if (timestamp === null) return null;
  const elapsedMs = Date.now() - timestamp;
  if (elapsedMs < 60_000) return "Just now";
  const minutes = Math.floor(elapsedMs / 60_000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

export async function fetchActiveDownloadCount(): Promise<number> {
  const items = await window.api.getTrayDownloads();
  return items.filter((item) => isActiveDownloadStatus(item.status)).length;
}

export function useUpdateState() {
  const [update, setUpdate] = useState<UpdateState | null>(null);

  useEffect(() => {
    let active = true;

    void window.api.getUpdateState().then((initial) => {
      if (active) setUpdate(initial);
    });

    const unsubscribe = window.api.onUpdateStateChanged((next) => {
      setUpdate(next);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const checkForUpdates = useCallback(() => window.api.checkForUpdates(), []);
  const downloadUpdate = useCallback(() => window.api.downloadUpdate(), []);
  const installUpdate = useCallback(() => window.api.installUpdate(), []);

  return {
    update,
    checkForUpdates,
    downloadUpdate,
    installUpdate,
  };
}
