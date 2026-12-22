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
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium text-zinc-100">{title}</span>
          <button
            type="button"
            onClick={onReset}
            disabled={!modified}
            title={`Reset ${title.toLowerCase()}`}
            aria-label={`Reset ${title.toLowerCase()}`}
            className="rounded p-0.5 text-zinc-500 transition hover:text-zinc-200 disabled:opacity-40"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
        <p className="text-xs text-zinc-400">{description}</p>
      </div>

      <div className="flex items-center gap-2">
        <Select
          value={family ?? DEFAULT_TOKEN}
          onValueChange={(val) =>
            onFamilyChange(val === DEFAULT_TOKEN ? null : val)
          }
        >
          <SelectTrigger className="h-8 w-44 border-zinc-800 bg-zinc-900/90 text-xs text-zinc-100">
            <SelectValue placeholder={defaultLabel} />
          </SelectTrigger>
          <SelectContent className="max-h-72 border-zinc-800 bg-zinc-950 text-zinc-100">
            <SelectItem value={DEFAULT_TOKEN}>{defaultLabel}</SelectItem>
            {loading && (
              <SelectItem value="__loading__" disabled>
                Loading fonts...
              </SelectItem>
            )}
            {fonts.map((font) => (
              <SelectItem
                key={font}
                value={font}
                style={{ fontFamily: `"${font.replaceAll('"', '\\"')}"` }}
              >
                {font}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={String(size)}
          onValueChange={(val) => onSizeChange(Number(val))}
        >
          <SelectTrigger className="h-8 w-24 border-zinc-800 bg-zinc-900/90 text-xs text-zinc-100">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-zinc-800 bg-zinc-950 text-zinc-100">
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

function Prompt() {
  return (
    <>
      <span className="text-emerald-400">➜</span>{" "}
      <span className="text-sky-300">t3code</span>{" "}
      <span className="text-purple-300">
        git:(<span className="text-red-400">main</span>)
      </span>{" "}
      <span className="text-amber-300">✗</span>
    </>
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
    <section className="mx-auto w-full max-w-4xl space-y-4 text-zinc-100">
      <h2 className="text-lg font-semibold tracking-tight">Typography</h2>

      <div className="divide-y divide-zinc-800/80 rounded-xl border border-zinc-800/80 bg-[#121212] p-5">
        {/* Interface font */}
        <div className="space-y-3 pb-6">
          <FontRow
            title="Interface font"
            description="Everything outside code blocks and the terminal."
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
            className="rounded-lg border border-zinc-800/80 bg-[#0d0d0d] px-4 py-3 font-sans leading-relaxed text-zinc-200"
            style={{ fontSize: `${prefs.sansSize}px` }}
          >
            Use <span className="font-medium text-white">frontend-design</span>{" "}
            to fix the flaky test in{" "}
            <span className="text-zinc-300">surface.test.ts</span> and align the
            header with{" "}
            <span className="text-zinc-300">SettingsPanels.tsx</span> before
            shipping.
          </div>
        </div>

        {/* Monospace font */}
        <div className="space-y-3 py-6">
          <FontRow
            title="Monospace font"
            description="Code blocks, diffs, file previews, and the terminal."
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

          {/* Diff + terminal preview */}
          <div className="overflow-hidden rounded-lg border border-zinc-800/80 bg-[#0b0b0b]">
            <div className="flex items-center justify-between border-b border-zinc-800/80 bg-[#141414] px-3.5 py-2 font-mono text-xs">
              <span className="text-zinc-200">src/formatUser.ts</span>
              <span className="space-x-2">
                <span className="text-red-400">-1</span>
                <span className="text-emerald-400">+1</span>
              </span>
            </div>

            <div
              className="border-b border-zinc-800/80 py-2 font-mono leading-6"
              style={{ fontSize: `${prefs.monoSize}px` }}
            >
              <div className="flex px-3">
                <span className="w-8 shrink-0 select-none text-zinc-500">
                  1
                </span>
                <code className={`min-w-0 flex-1 ${wrapClass}`}>
                  <span className="text-red-400">export function</span>{" "}
                  <span className="text-purple-300">formatUser</span>(user:{" "}
                  <span className="text-sky-300">User</span>) {"{"}
                </code>
              </div>
              <div className="flex border-l-2 border-red-500 bg-red-950/35 px-2.5">
                <span className="w-8 shrink-0 select-none text-red-400/80">
                  2
                </span>
                <code className={`min-w-0 flex-1 ${wrapClass}`}>
                  {"  "}
                  <span className="text-red-400">return</span>{" "}
                  user.name.toUpperCase();
                </code>
              </div>
              <div className="flex border-l-2 border-emerald-500 bg-emerald-950/35 px-2.5">
                <span className="w-8 shrink-0 select-none text-emerald-400/80">
                  2
                </span>
                <code className={`min-w-0 flex-1 ${wrapClass}`}>
                  {"  "}
                  <span className="text-red-400">return</span>{" "}
                  <span className="text-sky-300">
                    {"`${user.name} <${user.email}>`"}
                  </span>
                  ; <span className="text-zinc-500">// 0O 1lI</span>
                </code>
              </div>
              <div className="flex px-3">
                <span className="w-8 shrink-0 select-none text-zinc-500">
                  3
                </span>
                <code>{"}"}</code>
              </div>
            </div>

            <pre
              className={`px-3.5 py-3 font-mono leading-6 text-zinc-300 ${wrapClass}`}
              style={{ fontSize: `${prefs.monoSize}px` }}
            >
              <Prompt /> vpr dev{"\n\n"}
              {"  "}
              <span className="text-purple-300">VITE v7.1.1</span> ready in
              1.24s
              {"\n\n"}
              {"  ➜  Local:   "}
              <span className="text-sky-300">http://127.0.0.1:5173/</span>
              {"\n"}
              {"  ➜  Network: "}
              <span className="text-sky-300">http://192.168.1.24:5173/</span>
              {"\n\n"}
              <span className="text-emerald-400">✓ 85 passed</span>
              {"  "}
              <span className="text-amber-300">△ 2 warnings</span>
              {"  "}
              <span className="text-zinc-500">✗ 0 failed</span>
              {"\n\n"}
              <span className="font-semibold text-emerald-400">READY</span>{" "}
              watching for changes, press q to quit{"\n\n"}
              <Prompt />
            </pre>
          </div>
        </div>

        {/* Word wrap */}
        <div className="flex items-center justify-between gap-3 py-5">
          <div className="space-y-0.5">
            <label
              htmlFor="word-wrap"
              className="text-sm font-medium text-zinc-100"
            >
              Word wrap
            </label>
            <p className="text-xs text-zinc-400">
              Wrap long lines in code blocks, diffs, and file previews by
              default.
            </p>
          </div>
          <Switch
            id="word-wrap"
            checked={prefs.wordWrap}
            onCheckedChange={(checked) => update("wordWrap", checked)}
          />
        </div>

        {/* Advanced */}
        <Collapsible
          open={advancedOpen}
          onOpenChange={setAdvancedOpen}
          className="pt-4"
        >
          <CollapsibleTrigger className="flex items-center gap-1.5 text-sm text-zinc-400 transition hover:text-zinc-200">
            <ChevronRight
              className={`size-3.5 transition-transform ${advancedOpen ? "rotate-90" : ""}`}
            />
            Advanced
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-3 text-xs text-zinc-400">
            OpenType defaults: cv02 cv03 cv04 cv11 on UI and calt liga on
            monospace.
          </CollapsibleContent>
        </Collapsible>
      </div>
    </section>
  );
}
