"use client";

import { useCallback } from "react";

export const AnalyzeUrl = (
  setAnalyzing: (analyzing: boolean) => void,
  setAnalyzeError: (error: string | null) => void,
  setMetadata: (metadata: any | null) => void,
  setDownloadPlaylist: (isPlaylist: boolean) => void,
  analyzeRequestIdRef: React.RefObject<number>,
  lastAnalyzedUrlRef: React.RefObject<string | null>,
) => {
  return useCallback(
    async (cleanUrl: string) => {
      const requestId = ++analyzeRequestIdRef.current;
      lastAnalyzedUrlRef.current = cleanUrl;
      setAnalyzing(true);
      setAnalyzeError(null);
      setMetadata(null);

      try {
        const info = await window.api.fetchMetadata(cleanUrl);
        if (analyzeRequestIdRef.current !== requestId) return;
        setMetadata(info);
        setDownloadPlaylist(info.isPlaylist);
      } catch (err) {
        if (analyzeRequestIdRef.current !== requestId) return;
        setAnalyzeError(
          err instanceof Error ? err.message : "Failed to fetch video info",
        );
      } finally {
        if (analyzeRequestIdRef.current === requestId) {
          setAnalyzing(false);
        }
      }
    },
    [
      setMetadata,
      setAnalyzing,
      analyzeRequestIdRef,
      setAnalyzeError,
      lastAnalyzedUrlRef,
      setDownloadPlaylist,
    ],
  );
};
