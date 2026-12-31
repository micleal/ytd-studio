import { useState } from "react";

import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";

import type {
  BinaryStatus,
  CookiesBrowser,
  YtDlpCheckInterval,
} from "@ytd/shared";
import { Button } from "@ytd/ui/components/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@ytd/ui/components/combobox";
import { Input } from "@ytd/ui/components/input";
import { Label } from "@ytd/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ytd/ui/components/select";

interface BrowserCookieOption {
  value: CookiesBrowser;
  label: string;
}

const BROWSER_COOKIE_OPTIONS: BrowserCookieOption[] = [
  { value: "none", label: "None (do not use browser cookies)" },
  { value: "chrome", label: "Google Chrome" },
  { value: "edge", label: "Microsoft Edge" },
  { value: "firefox", label: "Mozilla Firefox" },
  { value: "zen", label: "Zen Browser" },
  { value: "brave", label: "Brave" },
  { value: "helium", label: "Helium Browser" },
  { value: "opera", label: "Opera" },
  { value: "vivaldi", label: "Vivaldi" },
  { value: "chromium", label: "Chromium" },
  { value: "safari", label: "Safari" },
  { value: "whale", label: "Naver Whale" },
];

interface ToolsSettingsProps {
  ytDlpPath: string;
  onYtDlpPathChange: (path: string) => void;
  ffmpegPath: string;
  onFfmpegPathChange: (path: string) => void;
  ytDlpCheckInterval: YtDlpCheckInterval;
  onYtDlpCheckIntervalChange: (interval: YtDlpCheckInterval) => void;
  cookiesFromBrowser: CookiesBrowser;
  onCookiesFromBrowserChange: (browser: CookiesBrowser) => void;
  binaryStatus: BinaryStatus | null;
  onRecheck: () => Promise<void>;
}

export function ToolsSettings({
  ytDlpPath,
  onYtDlpPathChange,
  ffmpegPath,
  onFfmpegPathChange,
  ytDlpCheckInterval,
  onYtDlpCheckIntervalChange,
  cookiesFromBrowser,
  onCookiesFromBrowserChange,
  binaryStatus,
  onRecheck,
}: ToolsSettingsProps) {
  const [checking, setChecking] = useState(false);

  const selectedBrowserOption =
    BROWSER_COOKIE_OPTIONS.find((opt) => opt.value === cookiesFromBrowser) ??
    BROWSER_COOKIE_OPTIONS[0];

  const handleRecheck = async () => {
    setChecking(true);
    try {
      await onRecheck();
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="ytdlp-path">yt-dlp Executable</Label>
        <Input
          id="ytdlp-path"
          value={ytDlpPath}
          onChange={(e) => onYtDlpPathChange(e.target.value)}
          placeholder="yt-dlp"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="ytdlp-check-interval">yt-dlp Check Interval</Label>
        <Select
          value={ytDlpCheckInterval}
          onValueChange={(value) =>
            onYtDlpCheckIntervalChange(value as YtDlpCheckInterval)
          }
        >
          <SelectTrigger id="ytdlp-check-interval">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="daily">Every day</SelectItem>
            <SelectItem value="weekly">Every 7 days</SelectItem>
            <SelectItem value="monthly">Every month</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="ffmpeg-path">FFmpeg Executable</Label>
        <Input
          id="ffmpeg-path"
          value={ffmpegPath}
          onChange={(e) => onFfmpegPathChange(e.target.value)}
          placeholder="ffmpeg"
        />
      </div>

      <div className="bg-muted/40 space-y-2 rounded-lg border p-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-foreground font-medium">Dependency Status</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={handleRecheck}
            disabled={checking}
          >
            <RefreshCw
              className={`mr-1 h-3 w-3 ${checking ? "animate-spin" : ""}`}
            />
            Re-check
          </Button>
        </div>
        <div className="flex items-center gap-2">
          {binaryStatus?.ytDlpAvailable ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
          ) : (
            <AlertTriangle className="text-destructive h-3.5 w-3.5 shrink-0" />
          )}
          <span className="text-muted-foreground">
            yt-dlp:{" "}
            <span className="text-foreground font-mono">
              {binaryStatus?.ytDlpAvailable
                ? binaryStatus.ytDlpVersion
                : "Not found"}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          {binaryStatus?.ffmpegAvailable ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
          )}
          <span className="text-muted-foreground">
            FFmpeg:{" "}
            <span className="text-foreground font-mono">
              {binaryStatus?.ffmpegAvailable
                ? binaryStatus.ffmpegVersion
                : "Not found (needed for merging/audio)"}
            </span>
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="cookies-browser">Browser Cookies</Label>
        <Combobox
          items={BROWSER_COOKIE_OPTIONS}
          value={selectedBrowserOption}
          onValueChange={(option) =>
            onCookiesFromBrowserChange(option ? option.value : "none")
          }
          itemToStringLabel={(item) => item.label}
          isItemEqualToValue={(item, value) => item.value === value.value}
        >
          <ComboboxInput
            id="cookies-browser"
            placeholder="Select a browser..."
          />
          <ComboboxContent>
            <ComboboxEmpty>No matching browser.</ComboboxEmpty>
            <ComboboxList>
              {(item: BrowserCookieOption) => (
                <ComboboxItem key={item.value} value={item}>
                  {item.label}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
        <p className="text-muted-foreground text-[11px]">
          Passes <code className="font-mono">--cookies-from-browser</code> to
          yt-dlp for age-restricted or login-protected videos.
        </p>
      </div>
    </>
  );
}
