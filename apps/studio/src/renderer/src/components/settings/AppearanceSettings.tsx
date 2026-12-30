import type { PlayerTitleBarStyle, ThemeMode } from "@ytd/shared";
import { cn } from "@ytd/ui";
import { Label } from "@ytd/ui/components/label";

import { TypographySettings } from "./TypographSettings";

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const PLAYER_TITLEBAR_OPTIONS: Array<{
  value: PlayerTitleBarStyle;
  label: string;
  description: string;
}> = [
  {
    value: "overlay",
    label: "Overlay",
    description: "Transparent bar over video, fades out when idle",
  },
  {
    value: "classic",
    label: "Classic",
    description: "Solid bar above the video area",
  },
];

function PlayerTitleBarPreviewCard({ mode }: { mode: PlayerTitleBarStyle }) {
  const isOverlay = mode === "overlay";
  return (
    <div className="border-border relative flex h-20 w-full flex-col overflow-hidden rounded-lg border bg-zinc-950">
      {!isOverlay && (
        <div className="bg-background border-border flex h-4 shrink-0 items-center justify-between border-b px-2">
          <div className="flex items-center gap-1">
            <span className="bg-primary/40 size-2 rounded-[2px]" />
            <span className="bg-muted-foreground/40 h-1 w-8 rounded-full" />
          </div>
          <div className="flex items-center gap-1">
            <span className="bg-muted-foreground/30 h-1.5 w-3 rounded-sm" />
            <span className="bg-muted-foreground/30 h-1.5 w-3 rounded-sm" />
          </div>
        </div>
      )}
      <div className="relative flex flex-1 items-center justify-center bg-linear-to-br from-zinc-800 via-zinc-900 to-black">
        {isOverlay && (
          <div className="absolute inset-x-0 top-0 flex h-5 items-center justify-between bg-linear-to-b from-black/80 via-black/40 to-transparent px-2">
            <div className="flex items-center gap-1">
              <span className="size-2 rounded-[2px] bg-white/30" />
              <span className="h-1 w-8 rounded-full bg-white/70" />
            </div>
            <div className="flex items-center gap-1">
              <span className="h-1.5 w-3 rounded-sm bg-white/40" />
              <span className="h-1.5 w-3 rounded-sm bg-white/40" />
            </div>
          </div>
        )}
        <div className="h-3 w-3 rounded-full bg-white/25" />
        <div className="absolute inset-x-0 bottom-0 flex h-4 items-center gap-1.5 bg-linear-to-t from-black/80 to-transparent px-2">
          <span className="h-1 flex-1 rounded-full bg-white/25" />
        </div>
      </div>
    </div>
  );
}

function ThemePreviewCard({ mode }: { mode: "light" | "dark" }) {
  const isDark = mode === "dark";
  return (
    <div
      className={cn(
        "relative flex h-24 w-full flex-col overflow-hidden rounded-lg border",
        isDark ? "border-zinc-800 bg-zinc-950" : "border-zinc-200 bg-white",
      )}
    >
      {/* Titlebar */}
      <div
        className={cn(
          "flex h-4 shrink-0 items-center justify-between border-b px-2",
          isDark
            ? "border-zinc-800 bg-zinc-950"
            : "border-zinc-200 bg-zinc-50",
        )}
      >
        <div className="flex items-center gap-1">
          <span
            className={cn(
              "size-2 rounded-[2px]",
              isDark ? "bg-sky-400" : "bg-zinc-900",
            )}
          />
          <span
            className={cn(
              "h-1 w-3 rounded-full",
              isDark ? "bg-zinc-700" : "bg-zinc-300",
            )}
          />
          <span
            className={cn(
              "h-1 w-2.5 rounded-full",
              isDark ? "bg-zinc-800" : "bg-zinc-200",
            )}
          />
        </div>
        <div className="flex items-center gap-1">
          {/* <span
            className={cn(
              "h-0.5 w-1.5 rounded-full",
              isDark ? "bg-zinc-600" : "bg-zinc-400",
            )}
          />
          <span
            className={cn(
              "size-1.5 rounded-[1px] border",
              isDark ? "border-zinc-600" : "border-zinc-400",
            )}
          />
          <span
            className={cn(
              "h-0.5 w-1.5 rounded-full",
              isDark ? "bg-zinc-600" : "bg-zinc-400",
            )}
          /> */}
        </div>
      </div>

      {/* App body */}
      <div className="flex flex-1 flex-col gap-1.5 px-3 py-2">
        {/* Header action pills */}
        <div className="flex items-center justify-end gap-1">
          <span
            className={cn(
              "h-2 w-6 rounded-sm",
              isDark ? "bg-zinc-800" : "bg-zinc-200",
            )}
          />
          <span
            className={cn(
              "h-2 w-6 rounded-sm",
              isDark ? "bg-zinc-800" : "bg-zinc-200",
            )}
          />
        </div>

        {/* URL Composer */}
        <div
          className={cn(
            "flex items-center justify-between gap-1.5 rounded-md border px-1.5 py-1",
            isDark
              ? "border-zinc-800 bg-zinc-900"
              : "border-zinc-200 bg-zinc-50",
          )}
        >
          <span
            className={cn(
              "h-1.5 w-1/2 rounded-full",
              isDark ? "bg-zinc-700" : "bg-zinc-300",
            )}
          />
          <div className="flex items-center gap-1">
            <span
              className={cn(
                "h-2.5 w-4 rounded-sm",
                isDark ? "bg-zinc-800" : "bg-zinc-200",
              )}
            />
            <span
              className={cn(
                "h-2.5 w-6 rounded-sm",
                isDark ? "bg-zinc-100" : "bg-zinc-900",
              )}
            />
          </div>
        </div>

        {/* Download card with thumbnail & progress */}
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-md border p-1.5",
            isDark
              ? "border-zinc-800 bg-zinc-900/70"
              : "border-zinc-200 bg-zinc-50/70",
          )}
        >
          <span
            className={cn(
              "h-5 w-8 shrink-0 rounded-sm",
              isDark ? "bg-zinc-800" : "bg-zinc-200",
            )}
          />
          <div className="flex flex-1 flex-col gap-1">
            <span
              className={cn(
                "h-1.5 w-3/4 rounded-full",
                isDark ? "bg-zinc-700" : "bg-zinc-300",
              )}
            />
            <div
              className={cn(
                "h-1 w-full overflow-hidden rounded-full",
                isDark ? "bg-zinc-800" : "bg-zinc-200",
              )}
            >
              <div
                className={cn(
                  "h-full w-2/3 rounded-full",
                  isDark ? "bg-sky-400" : "bg-zinc-900",
                )}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface AppearanceSettingsProps {
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  playerTitleBarStyle: PlayerTitleBarStyle;
  onPlayerTitleBarStyleChange: (style: PlayerTitleBarStyle) => void;
}

export function AppearanceSettings({
  theme,
  onThemeChange,
  playerTitleBarStyle,
  onPlayerTitleBarStyleChange,
}: AppearanceSettingsProps) {
  return (
    <>
      <div className="space-y-3">
        <Label>Color scheme</Label>
        <div
          role="radiogroup"
          aria-label="Color scheme"
          className="grid grid-cols-3 gap-3"
        >
          {THEME_OPTIONS.map(({ value, label }) => {
            const selected = theme === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onThemeChange(value)}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-xl border p-1.5 transition-colors",
                  selected
                    ? "border-ring ring-ring/40 bg-accent/40 ring-1"
                    : "border-border hover:border-muted-foreground/40 hover:bg-muted/40",
                )}
              >
                {value === "system" ? (
                  <div className="relative h-24 w-full overflow-hidden rounded-lg">
                    <ThemePreviewCard mode="light" />
                    <div
                      className="absolute inset-0"
                      style={{ clipPath: "inset(0 0 0 50%)" }}
                    >
                      <ThemePreviewCard mode="dark" />
                    </div>
                  </div>
                ) : (
                  <ThemePreviewCard mode={value} />
                )}
                <span
                  className={cn(
                    "pb-1 text-xs font-medium",
                    selected ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <Label>Player titlebar</Label>
        <div
          role="radiogroup"
          aria-label="Player titlebar"
          className="grid grid-cols-2 gap-3"
        >
          {PLAYER_TITLEBAR_OPTIONS.map(({ value, label, description }) => {
            const selected = playerTitleBarStyle === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onPlayerTitleBarStyleChange(value)}
                className={cn(
                  "flex flex-col items-start gap-2 rounded-xl border p-1.5 text-left transition-colors",
                  selected
                    ? "border-ring ring-ring/40 bg-accent/40 ring-1"
                    : "border-border hover:border-muted-foreground/40 hover:bg-muted/40",
                )}
              >
                <PlayerTitleBarPreviewCard mode={value} />
                <div className="px-1 pb-1">
                  <div
                    className={cn(
                      "text-xs font-medium",
                      selected ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {label}
                  </div>
                  <div className="text-muted-foreground text-[11px]">
                    {description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Fonts</Label>
        <TypographySettings />
      </div>
    </>
  );
}
