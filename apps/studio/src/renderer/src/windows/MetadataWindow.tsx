import { useEffect, useMemo, useRef, useState } from "react";

import { StreamLanguage } from "@codemirror/language";
import CodeMirror, { EditorView } from "@uiw/react-codemirror";
import { Plus, Save, Trash2, X } from "lucide-react";

import { Button } from "@ytd/ui/components/button";
import { Input } from "@ytd/ui/components/input";
import { Label } from "@ytd/ui/components/label";
import { ScrollArea } from "@ytd/ui/components/scroll-area";

interface SubtitleDraft {
  name: string;
  language: string;
  content: string;
  source?: "sidecar" | "embedded";
  streamIndex?: number;
  editable?: boolean;
}
interface TagDraft {
  id: number;
  key: string;
  value: string;
}

const emptySubtitle = (): SubtitleDraft => ({
  name: "subtitle.srt",
  language: "en",
  content: "1\n00:00:00,000 --> 00:00:02,000\n",
});

const subtitleLanguage = StreamLanguage.define({
  startState: () => ({}),
  token(stream) {
    if (!stream.sol()) {
      stream.skipToEnd();
      return null;
    }
    if (stream.match(/^\s*(?:WEBVTT|NOTE\b).*$/i)) return "keyword";
    if (stream.match(/^\s*\d+\s*$/)) return "number";
    if (
      stream.match(
        /^\s*(?:\d{2}:)?\d{2}:\d{2}[,.]\d{3}\s+-->\s+(?:\d{2}:)?\d{2}:\d{2}[,.]\d{3}.*$/,
      )
    )
      return "atom";
    if (stream.match(/^\s*\[(?:Script Info|V4\+? Styles|Events)\]\s*$/i))
      return "keyword";
    if (stream.match(/^\s*(?:Dialogue|Comment|Format|Style):/i))
      return "propertyName";
    stream.skipToEnd();
    return null;
  },
});

export function MetadataWindow() {
  const [filePath, setFilePath] = useState(
    () => new URLSearchParams(window.location.search).get("file") ?? "",
  );
  const nextTagId = useRef(0);
  const [tags, setTags] = useState<TagDraft[]>([]);
  const [subtitles, setSubtitles] = useState<SubtitleDraft[]>([]);
  const [embedSubtitles, setEmbedSubtitles] = useState(false);
  const [selectedSubtitle, setSelectedSubtitle] = useState(0);
  const [busy, setBusy] = useState(() =>
    Boolean(new URLSearchParams(window.location.search).get("file")),
  );
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [editorFocused, setEditorFocused] = useState(false);
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark"),
  );

  useEffect(() => {
    document.title = "Metadata Editor";
    return window.api.onMetadataEditorFileChanged((path) => {
      setFilePath(path);
      setBusy(true);
      setError("");
    });
  }, []);

  useEffect(() => {
    if (!filePath) return;
    let cancelled = false;
    window.api
      .getEditableMetadata(filePath)
      .then((result) => {
        if (cancelled) return;
        setTags(
          Object.entries(result.tags).map(([key, value]) => ({
            id: nextTagId.current++,
            key,
            value,
          })),
        );
        setSubtitles(result.subtitles);
        setSelectedSubtitle(0);
        setEmbedSubtitles(
          result.subtitles.some((track) => track.source === "embedded"),
        );
        setSaved(false);
      })
      .catch((cause) => {
        if (cancelled) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not read this media file.",
        );
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filePath]);

  const updateSubtitle = (patch: Partial<SubtitleDraft>) =>
    setSubtitles((current) =>
      current.map((subtitle, index) =>
        index === selectedSubtitle ? { ...subtitle, ...patch } : subtitle,
      ),
    );
  const editorExtensions = useMemo(
    () => [subtitleLanguage, EditorView.lineWrapping],
    [],
  );
  const activeSubtitle = subtitles[selectedSubtitle];
  const lineCount = activeSubtitle?.content.split("\n").length ?? 0;

  useEffect(() => {
    const observer = new MutationObserver(() =>
      setIsDark(document.documentElement.classList.contains("dark")),
    );
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const tagRecord = Object.fromEntries(
        tags.map(({ key, value }) => [key, value]),
      );
      await window.api.saveEditableMetadata(
        filePath,
        tagRecord,
        subtitles,
        embedSubtitles,
      );
      setSaved(true);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save metadata.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-background text-foreground flex h-screen flex-col overflow-hidden">
      <div className="app-drag bg-background/95 relative flex h-9 shrink-0 items-center justify-between border-b">
        <span className="text-muted-foreground pointer-events-none absolute inset-x-0 truncate text-center text-xs font-medium">
          Metadata Editor
        </span>
        <span className="text-muted-foreground ml-3 text-xs">YTD Studio</span>
        <Button
          variant="ghost"
          size="icon"
          className="app-no-drag ml-auto h-9 w-11 rounded-none"
          onClick={() => void window.api.closeWindow()}
          aria-label="Close"
        >
          <X className="size-4" />
        </Button>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-5 p-5">
          <div>
            <h1 className="text-base font-semibold">Edit media metadata</h1>
            <p className="text-muted-foreground mt-1 text-xs break-all">
              {filePath}
            </p>
          </div>
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Tags</h2>
                <p className="text-muted-foreground text-xs">
                  Edit any FFmpeg/yt-dlp metadata tag. Empty values remove a
                  tag.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setTags((current) => [
                    ...current,
                    {
                      id: nextTagId.current++,
                      key: `custom_${current.length + 1}`,
                      value: "",
                    },
                  ])
                }
              >
                <Plus className="mr-1 size-3" /> Add tag
              </Button>
            </div>
            {tags.map((tag) => (
              <div
                className="grid grid-cols-[minmax(120px,0.8fr)_minmax(160px,2fr)_32px] gap-2"
                key={tag.id}
              >
                <Input
                  aria-label="Metadata tag name"
                  placeholder="Tag name"
                  value={tag.key}
                  onChange={(event) => {
                    const nextKey = event.target.value;
                    setTags((current) =>
                      current.map((entry) =>
                        entry.id === tag.id
                          ? { ...entry, key: nextKey }
                          : entry,
                      ),
                    );
                  }}
                />
                <Input
                  aria-label={`${tag.key || "Metadata"} value`}
                  placeholder="Value (blank removes tag)"
                  value={tag.value}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setTags((current) =>
                      current.map((entry) =>
                        entry.id === tag.id
                          ? { ...entry, value: nextValue }
                          : entry,
                      ),
                    );
                  }}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove metadata tag"
                  onClick={() =>
                    setTags((current) =>
                      current.filter((entry) => entry.id !== tag.id),
                    )
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            {tags.length === 0 && (
              <p className="text-muted-foreground rounded-lg border border-dashed p-4 text-center text-xs">
                No embedded tags found. Add tags to set title, artist, album,
                genre, date, and more.
              </p>
            )}
          </section>
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Subtitles</h2>
                <p className="text-muted-foreground text-xs">
                  Edit embedded subtitle streams and create or edit SRT, VTT,
                  ASS, SSA, and LRC sidecar files.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSubtitles((current) => [...current, emptySubtitle()]);
                  setSelectedSubtitle(subtitles.length);
                }}
              >
                <Plus className="mr-1 size-3" /> New
              </Button>
            </div>
            {subtitles.length > 0 && (
              <div className="grid grid-cols-[150px_minmax(0,1fr)] gap-3">
                <div className="space-y-1">
                  {subtitles.map((subtitle, index) => (
                    <Button
                      key={`${subtitle.name}-${index}`}
                      variant={
                        index === selectedSubtitle ? "secondary" : "ghost"
                      }
                      className="w-full justify-start truncate text-xs"
                      onClick={() => setSelectedSubtitle(index)}
                    >
                      <span className="bg-muted mr-1 rounded px-1 text-[9px]">
                        {subtitle.source === "embedded" ? "IN FILE" : "SIDE"}
                      </span>
                      {subtitle.name || `Subtitle ${index + 1}`}
                    </Button>
                  ))}
                </div>
                <div className="space-y-2">
                  {subtitles[selectedSubtitle] && (
                    <>
                      <div className="grid grid-cols-[1fr_100px_32px] gap-2">
                        <div>
                          <Label className="text-xs">Filename</Label>
                          <Input
                            value={subtitles[selectedSubtitle].name}
                            onChange={(event) =>
                              updateSubtitle({ name: event.target.value })
                            }
                          />
                        </div>
                        <div>
                          <Label className="text-xs">Language</Label>
                          <Input
                            value={subtitles[selectedSubtitle].language}
                            onChange={(event) =>
                              updateSubtitle({ language: event.target.value })
                            }
                          />
                        </div>
                        <Button
                          className="mt-5"
                          variant="ghost"
                          size="icon"
                          aria-label="Remove subtitle"
                          onClick={() => {
                            setSubtitles((current) =>
                              current.filter(
                                (_, index) => index !== selectedSubtitle,
                              ),
                            );
                            setSelectedSubtitle(
                              Math.max(0, selectedSubtitle - 1),
                            );
                          }}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                      {subtitles[selectedSubtitle].editable === false && (
                        <p className="bg-muted text-muted-foreground rounded-md px-2 py-1.5 text-xs">
                          This is an image based subtitle. Its contents cannot
                          be edited as text, but it can be kept or removed.
                        </p>
                      )}
                      <ScrollArea className="bg-background max-h-[52vh] min-h-80 rounded-md border">
                        <CodeMirror
                          value={subtitles[selectedSubtitle].content}
                          onChange={(value) =>
                            updateSubtitle({ content: value })
                          }
                          extensions={editorExtensions}
                          basicSetup={{
                            highlightActiveLine: true,
                            highlightActiveLineGutter: true,
                            foldGutter: false,
                          }}
                          theme={isDark ? "dark" : "light"}
                          height={`${Math.max(320, lineCount * 20)}px`}
                          readOnly={
                            subtitles[selectedSubtitle].editable === false
                          }
                          onFocus={() => setEditorFocused(true)}
                          onBlur={() => setEditorFocused(false)}
                          aria-label="Subtitle code editor"
                        />
                      </ScrollArea>
                      <div className="text-muted-foreground flex h-7 items-center justify-between border-t px-2.5 text-[10px]">
                        <span>
                          {subtitles[selectedSubtitle].name
                            .toLowerCase()
                            .endsWith(".vtt")
                            ? "WEBVTT"
                            : subtitles[selectedSubtitle].name
                                  .toLowerCase()
                                  .match(/\.(ass|ssa)$/)
                              ? "ASS/SSA"
                              : "SRT"}
                        </span>
                        <span>
                          {editorFocused ? "Editor focused · " : ""}
                          {lineCount} lines ·{" "}
                          {subtitles[selectedSubtitle].content.length} chars
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
            {subtitles.length === 0 && (
              <p className="text-muted-foreground rounded-lg border border-dashed p-4 text-center text-xs">
                No subtitle files beside this media. Create a track to add one.
              </p>
            )}
            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={embedSubtitles}
                onChange={(event) => setEmbedSubtitles(event.target.checked)}
              />{" "}
              Embed these subtitles into the media file when saving
            </label>
          </section>
          {error && (
            <p
              role="alert"
              className="bg-destructive/10 text-destructive rounded-md p-2 text-xs"
            >
              {error}
            </p>
          )}
        </div>
      </ScrollArea>
      <div className="flex shrink-0 items-center justify-between border-t px-5 py-3">
        <span className="text-muted-foreground text-xs">
          {busy
            ? "Working…"
            : saved
              ? "Saved"
              : "Changes save to the media file"}
        </span>
        <Button onClick={() => void save()} disabled={busy || !filePath}>
          <Save className="mr-2 size-4" />
          Save changes
        </Button>
      </div>
    </div>
  );
}
