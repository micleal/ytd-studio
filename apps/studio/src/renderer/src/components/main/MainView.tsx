import { AlertTriangle } from "lucide-react";

import type { BinaryStatus } from "@ytd/shared";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@ytd/ui";
import { ScrollArea } from "@ytd/ui/components/scroll-area";
import { Skeleton } from "@ytd/ui/components/skeleton";

import { Composer } from "../composer/Composer";
import { DownloaderSavedQueue } from "../composer/DownloaderSavedQueue";
import { MetadataPreview } from "../composer/MetadataPreview";
import { DownloadsSection } from "../download/DownloadsSection";

interface MainViewProps {
  binaryStatus: BinaryStatus;
  setSettingsOpen: (e: boolean) => void;
}

export function MainView({ binaryStatus, setSettingsOpen }: MainViewProps) {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <main className="mx-auto w-full max-w-5xl space-y-6 px-6 py-6">
        {/* Missing yt-dlp alert */}
        {binaryStatus && !binaryStatus.ytDlpAvailable && (
          <div className="border-destructive/40 bg-destructive/10 flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm">
            <div className="flex items-center gap-3">
              <AlertTriangle className="text-destructive h-5 w-5 shrink-0" />
              <div>
                <p className="text-destructive font-medium">
                  yt-dlp was not found on your system
                </p>
                <p className="text-muted-foreground text-xs">
                  Install yt-dlp (e.g.{" "}
                  <code className="font-mono">
                    winget install yt-dlp.yt-dlp
                  </code>
                  ) or set its path in Settings.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSettingsOpen(true)}
            >
              Configure
            </Button>
          </div>
        )}

        {/* Composer Card */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">New Download</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <Composer
              url={url}
              onUrlChange={(nextUrl) => {
                const trimmed = nextUrl.trim();
                setUrl(nextUrl);
                if (!trimmed) {
                  analyzeRequestIdRef.current += 1;
                  lastAnalyzedUrlRef.current = null;
                  setAnalyzing(false);
                  setAnalyzeError(null);
                  setMetadata(null);
                } else if (trimmed !== lastAnalyzedUrlRef.current) {
                  setAnalyzeError(null);
                  if (metadata && trimmed !== metadata.webpageUrl)
                    setMetadata(null);
                }
              }}
              onAnalyze={() => void handleAnalyze()}
              onPaste={() => void handlePaste()}
              analyzing={analyzing}
              canAnalyze={Boolean(binaryStatus?.ytDlpAvailable)}
              metadataHistory={metadataHistory}
              onSelectHistoryItem={handleSelectMetadataHistory}
              onDeleteHistoryItem={handleDeleteMetadataHistory}
              mode={mode}
              onModeChange={setMode}
              videoQuality={videoQuality}
              onVideoQualityChange={handleVideoQualityChange}
              videoFormat={videoFormat}
              onVideoFormatChange={setVideoFormat}
              audioFormat={audioFormat}
              onAudioFormatChange={setAudioFormat}
              audioQuality={audioQuality}
              onAudioQualityChange={setAudioQuality}
              embedThumbnail={embedThumbnail}
              onEmbedThumbnailChange={setEmbedThumbnail}
              embedMetadata={embedMetadata}
              onEmbedMetadataChange={setEmbedMetadata}
              embedSubtitles={embedSubtitles}
              onEmbedSubtitlesChange={setEmbedSubtitles}
              sponsorBlock={sponsorBlock}
              onSponsorBlockChange={setSponsorBlock}
              downloadPlaylist={downloadPlaylist}
              onDownloadPlaylistChange={(enabled) => {
                setDownloadPlaylist(enabled);
                const cleanUrl = url.trim();
                if (
                  cleanUrl &&
                  hasPlaylistSearchParam(cleanUrl) &&
                  binaryStatus?.ytDlpAvailable &&
                  isValidHttpUrl(cleanUrl)
                ) {
                  void runAnalyze(cleanUrl, enabled);
                }
              }}
            />

            {analyzeError && (
              <p className="text-destructive bg-destructive/10 rounded-md px-3 py-2 font-mono text-xs">
                {analyzeError}
              </p>
            )}

            {/* Metadata Preview */}
            {metadata && (
              <MetadataPreview
                metadata={metadata}
                onSave={saveCurrentToQueue}
                onDownload={async () => {
                  const cleanUrl = url.trim();
                  if (!cleanUrl || !settings.outputDir) return;
                  await launchDownload(makeDownloadItem(cleanUrl, metadata));
                }}
                alreadySaved={currentUrlAlreadyQueued}
                selectedSubtitleTracks={selectedSubtitleTracks}
                onSelectedSubtitleTracksChange={setSelectedSubtitleTracks}
              />
            )}
            {analyzing && !metadata && (
              <div
                className="bg-muted/30 flex gap-4 rounded-xl border p-3.5"
                aria-label="Loading metadata"
              >
                <Skeleton className="h-28 w-full shrink-0 rounded-lg sm:w-48" />
                <div className="min-w-0 flex-1 space-y-2 py-1">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="mt-3 h-3 w-1/2" />
                </div>
              </div>
            )}
            <DownloaderSavedQueue
              savedQueue={savedQueue}
              savedQueueAllHidden={savedQueueAllHidden}
              showHidden={showHidden}
              onShowHiddenChange={setShowHidden}
              onSavedQueueChange={setSavedQueue}
              collapsed={savedQueueCollapsed}
              onCollapsedChange={setSavedQueueCollapsed}
              onDownloadQueue={handleStartDownload}
              canDownload={Boolean(binaryStatus?.ytDlpAvailable)}
            />
          </CardContent>
        </Card>

        <DownloadsSection
          downloads={downloads}
          visibleDownloads={visibleDownloads}
          visibleDownloadBatches={visibleDownloadBatches}
          individualFilteredDownloads={individualFilteredDownloads}
          tabCounts={tabCounts}
          downloadTab={activeDownloadTab}
          setDownloadTab={setDownloadTab}
          activeTabMeta={activeTabMeta}
          hiddenCount={hiddenCount}
          showHidden={showHidden}
          setShowHidden={setShowHidden}
          hasFinished={hasFinished}
          handleClearCompleted={handleClearCompleted}
          expandedBatchLogs={expandedBatchLogs}
          setExpandedBatchLogs={setExpandedBatchLogs}
          collapsedBatchItems={collapsedBatchItems}
          setCollapsedBatchItems={setCollapsedBatchItems}
          handleToggleHidden={handleToggleHidden}
          handleCancel={handleCancel}
          handleCancelBatch={handleCancelBatch}
          handleRetry={handleRetry}
          handleRetryFailed={handleRetryFailed}
          handleRemove={handleRemove}
          handleRemoveBatch={handleRemoveBatch}
        />
      </main>
    </ScrollArea>
  );
}
