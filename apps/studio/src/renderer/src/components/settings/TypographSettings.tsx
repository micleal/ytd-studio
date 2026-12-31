import { useEffect } from "react";

import { RotateCcw } from "lucide-react";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@ytd/ui/components/combobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ytd/ui/components/select";

import {
  DEFAULT_TYPOGRAPHY,
  useTypographySettings,
} from "@/hooks/useTypographySettings";

const DEFAULT_TOKEN = "__default__";
const FONT_SIZES = [10, 11, 12, 13, 14, 15, 16, 17, 18, 20];

interface FontOption {
  value: string;
  label: string;
}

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
  const options: FontOption[] = [
    { value: DEFAULT_TOKEN, label: defaultLabel },
    ...fonts.map((font) => ({ value: font, label: font })),
  ];
  const selectedOption =
    options.find((opt) => opt.value === (family ?? DEFAULT_TOKEN)) ??
    options[0];

  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5">
          <span className="text-foreground text-sm font-medium">{title}</span>
          <button
            type="button"
            onClick={onReset}
            disabled={!modified}
            title={`Reset ${title.toLowerCase()}`}
            aria-label={`Reset ${title.toLowerCase()}`}
            className="text-muted-foreground hover:text-foreground rounded p-0.5 transition disabled:opacity-40"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
        <p className="text-muted-foreground text-xs">{description}</p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2 sm:flex">
        <Combobox
          items={options}
          value={selectedOption}
          onValueChange={(option) =>
            onFamilyChange(
              !option || option.value === DEFAULT_TOKEN ? null : option.value,
            )
          }
          itemToStringLabel={(item) => item.label}
          isItemEqualToValue={(item, value) => item.value === value.value}
        >
          <ComboboxInput
            placeholder={loading ? "Loading fonts…" : defaultLabel}
            className="w-full sm:w-56"
          />
          <ComboboxContent>
            <ComboboxEmpty>No matching fonts.</ComboboxEmpty>
            <ComboboxList>
              {(item: FontOption) => (
                <ComboboxItem key={item.value} value={item}>
                  {item.label}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>

        <Select
          value={String(size)}
          onValueChange={(val) => onSizeChange(Number(val))}
        >
          <SelectTrigger className="border-border bg-background text-foreground h-9 w-full text-xs sm:w-24">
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
    <section className="text-foreground mx-auto w-full max-w-4xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Typography</h2>
      </div>

      <div className="divide-border border-border bg-muted/40 divide-y rounded-xl border p-5">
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
            className="border-border bg-background text-foreground rounded-lg border px-4 py-3 leading-relaxed"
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
          <div className="border-border bg-background overflow-hidden rounded-lg border">
            <div className="border-border bg-muted/60 flex items-center justify-between border-b px-3.5 py-2 font-mono text-xs">
              <span className="text-foreground">Download output</span>
              <span className="text-emerald-600 dark:text-emerald-400">
                ● Live
              </span>
            </div>

            <div
              className="text-foreground space-y-1 py-2 leading-6"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: `${prefs.monoSize}px`,
              }}
            >
              <div className="flex px-3">
                <span className="text-muted-foreground w-8 shrink-0 select-none">
                  1
                </span>
                <code className={`min-w-0 flex-1 ${wrapClass}`}>
                  <span className="mr-2 text-emerald-600/80 select-none dark:text-emerald-400/80">
                    ›
                  </span>
                  [download] Extracting video information
                </code>
              </div>
              <div className="flex px-3">
                <span className="text-muted-foreground w-8 shrink-0 select-none">
                  2
                </span>
                <code className={`min-w-0 flex-1 ${wrapClass}`}>
                  <span className="mr-2 text-emerald-600/80 select-none dark:text-emerald-400/80">
                    ›
                  </span>
                  [download] Destination: downloads/video.mp4
                </code>
              </div>
              <div className="flex px-3">
                <span className="text-muted-foreground w-8 shrink-0 select-none">
                  2
                </span>
                <code className={`min-w-0 flex-1 ${wrapClass}`}>
                  <span className="mr-2 text-emerald-600/80 select-none dark:text-emerald-400/80">
                    ›
                  </span>
                  [download] 100% of 24.8 MiB at 8.2 MiB/s
                </code>
              </div>
              <div className="flex px-3">
                <span className="text-muted-foreground w-8 shrink-0 select-none">
                  3
                </span>
                <code className={`min-w-0 flex-1 ${wrapClass}`}>
                  <span className="mr-2 text-emerald-600/80 select-none dark:text-emerald-400/80">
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
