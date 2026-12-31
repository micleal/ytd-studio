import { useState } from "react";

import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
} from "lucide-react";

import type { UpdateChannel } from "@ytd/shared";
import { Button } from "@ytd/ui/components/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@ytd/ui/components/item";
import { Label } from "@ytd/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ytd/ui/components/select";
import { Switch } from "@ytd/ui/components/switch";

import { RestartConfirmDialog } from "@/components/UpdateDialog";
import {
  fetchActiveDownloadCount,
  UPDATE_CHANNEL_LABELS,
  useUpdateState,
} from "@/hooks/useUpdateState";

interface GeneralSettingsProps {
  autoAnalyzeUrl: boolean;
  onAutoAnalyzeUrlChange: (checked: boolean) => void;
  saveDownloadHistory: boolean;
  onSaveDownloadHistoryChange: (checked: boolean) => void;
  updateChannel: UpdateChannel;
  onUpdateChannelChange: (channel: UpdateChannel) => void;
}

export function GeneralSettings({
  autoAnalyzeUrl,
  onAutoAnalyzeUrlChange,
  saveDownloadHistory,
  onSaveDownloadHistoryChange,
  updateChannel,
  onUpdateChannelChange,
}: GeneralSettingsProps) {
  const { update, checkForUpdates, downloadUpdate, installUpdate } =
    useUpdateState();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [activeDownloads, setActiveDownloads] = useState(0);

  const handleInstallClick = async () => {
    const count = await fetchActiveDownloadCount();
    if (count > 0) {
      setActiveDownloads(count);
      setConfirmOpen(true);
      return;
    }
    await installUpdate();
  };

  const handleCheckOrRetry = () => {
    if (update?.status === "error" && update.availableVersion !== null) {
      void downloadUpdate();
    } else {
      void checkForUpdates();
    }
  };

  const isChecking = update?.status === "checking";
  const isDownloading = update?.status === "downloading";
  const isDownloaded = update?.status === "downloaded";
  const isError = update?.status === "error";

  const statusText = (() => {
    if (!update) return null;
    if (update.status === "checking") return "Checking for updates...";
    if (update.status === "available")
      return `v${update.availableVersion} available — downloading in background`;
    if (update.status === "downloading")
      return `Downloading v${update.availableVersion}... ${update.downloadProgress ?? 0}%`;
    if (update.status === "downloaded")
      return `v${update.availableVersion} is ready to install`;
    if (update.status === "error") return update.error ?? "Update check failed";
    if (update.status === "not-available")
      return `Up to date (v${update.currentVersion})`;
    return `Current version: v${update.currentVersion}`;
  })();

  return (
    <>
      <Item variant="outline" className="bg-muted/20">
        <ItemContent>
          <ItemTitle>
            <Label htmlFor="auto-analyze-url" className="cursor-pointer">
              Auto-Analyze URLs
            </Label>
          </ItemTitle>
          <ItemDescription>
            Automatically fetch video metadata when a valid URL is entered or
            pasted.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Switch
            id="auto-analyze-url"
            checked={autoAnalyzeUrl}
            onCheckedChange={onAutoAnalyzeUrlChange}
          />
        </ItemActions>
      </Item>

      <Item variant="outline" className="bg-muted/20">
        <ItemContent>
          <ItemTitle>
            <Label htmlFor="save-download-history" className="cursor-pointer">
              Save Download History
            </Label>
          </ItemTitle>
          <ItemDescription>
            Keep finished downloads in the list across app restarts.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Switch
            id="save-download-history"
            checked={saveDownloadHistory}
            onCheckedChange={onSaveDownloadHistoryChange}
          />
        </ItemActions>
      </Item>

      <Item variant="outline" className="bg-muted/20">
        <ItemContent>
          <ItemTitle>
            <Label htmlFor="update-channel">Update Track</Label>
          </ItemTitle>
          <ItemDescription>
            Choose which release channel YTD Studio checks for updates.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Select
            value={updateChannel}
            onValueChange={(value) =>
              onUpdateChannelChange(value as UpdateChannel)
            }
          >
            <SelectTrigger id="update-channel" className="w-28">
              <SelectValue>{UPDATE_CHANNEL_LABELS[updateChannel]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="release">Release</SelectItem>
              <SelectItem value="beta">Beta</SelectItem>
              <SelectItem value="alpha">Alpha</SelectItem>
            </SelectContent>
          </Select>
        </ItemActions>
      </Item>

      <Item variant="outline" className="bg-muted/20">
        <ItemContent>
          <ItemTitle>App Updates</ItemTitle>
          <ItemDescription className="flex items-center gap-1.5">
            {isError && (
              <AlertTriangle className="text-destructive h-3.5 w-3.5 shrink-0" />
            )}
            {update?.status === "not-available" && (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            )}
            <span className={isError ? "text-destructive line-clamp-2" : ""}>
              {statusText ?? "Loading update status..."}
            </span>
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          {isDownloaded ? (
            <Button
              type="button"
              size="sm"
              onClick={() => void handleInstallClick()}
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Restart &amp; Install
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!update || isChecking || isDownloading}
              onClick={handleCheckOrRetry}
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${isChecking || isDownloading ? "animate-spin" : ""}`}
              />
              {isError
                ? "Retry"
                : isDownloading
                  ? "Downloading..."
                  : isChecking
                    ? "Checking..."
                    : "Check for updates"}
            </Button>
          )}
        </ItemActions>
      </Item>

      <RestartConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        version={update?.availableVersion ?? null}
        activeDownloadCount={activeDownloads}
        onConfirm={() => {
          setConfirmOpen(false);
          void installUpdate();
        }}
      />
    </>
  );
}
