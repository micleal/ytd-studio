import { useEffect, useState } from "react";
import { ChevronRight, RotateCcw } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@ytd/ui/components/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ytd/ui/components/select";
import { Switch } from "@ytd/ui/components/switch";
import { Combobox } from "@ytd/ui/components/combobox";
import {
  DEFAULT_TYPOGRAPHY,
  useTypographySettings,
} from "@/hooks/useTypographySettings";

const DEFAULT_TOKEN = "__default__";
const FONT_SIZES = [10, 11, 12, 13, 14, 15, 16, 17, 18, 20];

interface FontRowProps {
  title: string;
  description: string;
  defaultLabel: string;
  family: string | null;
  size: number;
  modified: boolean;
  fonts: readonly string[];
  loading: boolean;
  onFamilyChange: (family: string | null) => void;
  onSizeChange: (size: number) => void;
  onReset: () => void;
}

function FontRow({
  title,
  description,
  defaultLabel,
  family,
  size,
  modified,
  fonts,
  loading,
  onFamilyChange,
  onSizeChange,
  onReset,
}: FontRowProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium text-foreground">{title}</span>
          <button
            type="button"
            onClick={onReset}
            disabled={!modified}
            title={`Reset ${title.toLowerCase()}`}
            aria-label={`Reset ${title.toLowerCase()}`}
            className="rounded p-0.5 text-muted-foreground transition hover:text-foreground disabled:opacity-40"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2 sm:flex">
        <Combobox
          options={[
            { value: DEFAULT_TOKEN, label: defaultLabel },
            ...fonts.map((font) => ({ value: font, label: font })),
          ]}
          value={family ?? DEFAULT_TOKEN}
          onValueChange={(value) =>
            onFamilyChange(value === DEFAULT_TOKEN ? null : value)
          }
          placeholder={loading ? "Loading fonts…" : defaultLabel}
          searchPlaceholder="Search fonts…"
          emptyText="No matching fonts."
          className="w-full sm:w-56"
        />

        <Select
          value={String(size)}
          onValueChange={(val) => onSizeChange(Number(val))}
        >
          <SelectTrigger className="h-9 w-full border-border bg-background text-xs text-foreground sm:w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-border bg-popover text-popover-foreground">
            {FONT_SIZES.map((option) => (
              <SelectItem key={option} value={String(option)}>
                {option} px
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export function TypographySettings() {
  const {
    prefs,
    systemFonts,
    loadingFonts,
    loadSystemFonts,
    update,
    resetTarget,
  } = useTypographySettings();
  const [advancedOpen, setAdvancedOpen] = useState(false);

  useEffect(() => {
    void loadSystemFonts();
  }, [loadSystemFonts]);

  const sansModified =
    prefs.sans !== null || prefs.sansSize !== DEFAULT_TYPOGRAPHY.sansSize;
  const monoModified =
    prefs.mono !== null || prefs.monoSize !== DEFAULT_TYPOGRAPHY.monoSize;

  const wrapClass = prefs.wordWrap
    ? "whitespace-pre-wrap break-words"
    : "overflow-x-auto whitespace-pre";

  return (
    <section className="mx-auto w-full max-w-4xl space-y-4 text-foreground">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Typography</h2>
      </div>

      <div className="divide-y divide-border rounded-xl border border-border bg-muted/40 p-5">
        {/* Interface font */}
        <div className="space-y-3 pb-6">
          <FontRow
            title="Interface font"
            description="Used throughout the app interface."
            defaultLabel="Inter Variable"
            family={prefs.sans}
            size={prefs.sansSize}
            modified={sansModified}
            fonts={systemFonts}
            loading={loadingFonts}
            onFamilyChange={(family) => update("sans", family)}
            onSizeChange={(size) => update("sansSize", size)}
            onReset={() => resetTarget("sans")}
          />

          <div
            className="rounded-lg border border-border bg-background px-4 py-3 leading-relaxed text-foreground"
            style={{
              fontFamily: "var(--font-sans)",
              fontSize: `${prefs.sansSize}px`,
            }}
          >
            Paste a video link to review its details, choose a download folder,
            then save it to your library and watch it in YTD Studio.
          </div>
        </div>

        {/* Monospace font */}
        <div className="space-y-3 py-6">
          <FontRow
            title="Monospace font"
            description="Used for download logs, code, diffs, and file previews."
            defaultLabel="Monaspace Neon Var"
            family={prefs.mono}
            size={prefs.monoSize}
            modified={monoModified}
            fonts={systemFonts}
            loading={loadingFonts}
            onFamilyChange={(family) => update("mono", family)}
            onSizeChange={(size) => update("monoSize", size)}
            onReset={() => resetTarget("mono")}
          />

          {/* Download log preview */}
          <div className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="flex items-center justify-between border-b border-border bg-muted/60 px-3.5 py-2 font-mono text-xs">
              <span className="text-foreground">Download output</span>
              <span className="text-emerald-600 dark:text-emerald-400">
                ● Live
              </span>
            </div>

            <div
              className="space-y-1 py-2 leading-6 text-foreground"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: `${prefs.monoSize}px`,
              }}
            >
              <div className="flex px-3">
                <span className="w-8 shrink-0 select-none text-muted-foreground">
                  1
                </span>
                <code className={`min-w-0 flex-1 ${wrapClass}`}>
                  <span className="mr-2 select-none text-emerald-600/80 dark:text-emerald-400/80">
                    ›
                  </span>
                  [download] Extracting video information
                </code>
              </div>
              <div className="flex px-3">
                <span className="w-8 shrink-0 select-none text-muted-foreground">
                  2
                </span>
                <code className={`min-w-0 flex-1 ${wrapClass}`}>
                  <span className="mr-2 select-none text-emerald-600/80 dark:text-emerald-400/80">
                    ›
                  </span>
                  [download] Destination: downloads/video.mp4
                </code>
              </div>
              <div className="flex px-3">
                <span className="w-8 shrink-0 select-none text-muted-foreground">
                  2
                </span>
                <code className={`min-w-0 flex-1 ${wrapClass}`}>
                  <span className="mr-2 select-none text-emerald-600/80 dark:text-emerald-400/80">
                    ›
                  </span>
                  [download] 100% of 24.8 MiB at 8.2 MiB/s
                </code>
              </div>
              <div className="flex px-3">
                <span className="w-8 shrink-0 select-none text-muted-foreground">
                  3
                </span>
                <code className={`min-w-0 flex-1 ${wrapClass}`}>
                  <span className="mr-2 select-none text-emerald-600/80 dark:text-emerald-400/80">
                    ›
                  </span>
                  [info] Download completed successfully
                </code>
              </div>
            </div>
          </div>
        </div>

        {/* Word wrap */}
        {/* <div className="flex items-center justify-between gap-3 py-5">
          <div className="space-y-0.5">
            <label
              htmlFor="word-wrap"
              className="text-sm font-medium text-foreground"
            >
              Word wrap
            </label>
            <p className="text-xs text-muted-foreground">
              Wrap long lines in code blocks, diffs, and file previews by
              default.
            </p>
          </div>
          <Switch
            id="word-wrap"
            checked={prefs.wordWrap}
            onCheckedChange={(checked) => update("wordWrap", checked)}
          />
        </div> */}

        {/* Advanced */}
        {/* <Collapsible
          open={advancedOpen}
          onOpenChange={setAdvancedOpen}
          className="pt-4"
        >
          <CollapsibleTrigger className="flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
            <ChevronRight
              className={`size-3.5 transition-transform ${advancedOpen ? "rotate-90" : ""}`}
            />
            Advanced
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-3 text-xs text-muted-foreground">
            OpenType defaults: cv02 cv03 cv04 cv11 on UI and calt liga on
            monospace.
          </CollapsibleContent>
        </Collapsible> */}
      </div>
    </section>
  );
}
