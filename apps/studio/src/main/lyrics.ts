import { Context, Effect, Layer } from "effect";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { readdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const COMPATIBLE_AUDIO_EXTENSIONS = new Set([
  ".m4a",
  ".mp3",
  ".flac",
  ".ogg",
  ".wav",
]);

const VTT_TIMESTAMP_REGEX =
  /(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})/;

function formatLrcTimestamp(
  hours: number,
  minutes: number,
  seconds: number,
  ms: number,
): string {
  const totalMinutes = hours * 60 + minutes;
  const centiseconds = Math.floor(ms / 10);
  return `[${String(totalMinutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}]`;
}

function cleanCueText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function vttToLrc(vttContent: string): string {
  const blocks = vttContent
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split(/\n{2,}/);
  const lines: string[] = [];
  let lastText = "";

  for (const block of blocks) {
    const rawLines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (rawLines.length === 0) continue;

    const timestampIndex = rawLines.findIndex((l) =>
      VTT_TIMESTAMP_REGEX.test(l),
    );
    if (timestampIndex === -1) continue;

    const match = rawLines[timestampIndex]?.match(VTT_TIMESTAMP_REGEX);
    if (!match) continue;

    const hours = match[1] ? Number.parseInt(match[1], 10) : 0;
    const minutes = Number.parseInt(match[2] ?? "0", 10);
    const seconds = Number.parseInt(match[3] ?? "0", 10);
    const ms = Number.parseInt(match[4] ?? "0", 10);

    const textParts = rawLines
      .slice(timestampIndex + 1)
      .map(cleanCueText)
      .filter(Boolean);

    const text = textParts.join(" ").trim();
    if (!text) continue;

    // Deduplicate consecutive identical lines (common in auto-generated captions)
    if (text === lastText) continue;
    lastText = text;

    lines.push(`${formatLrcTimestamp(hours, minutes, seconds, ms)} ${text}`);
  }

  return lines.join("\n");
}

async function findSubtitleFiles(audioFilePath: string): Promise<string[]> {
  const dir = dirname(audioFilePath);
  const ext = extname(audioFilePath);
  const base = basename(audioFilePath, ext);
  const entries = await readdir(dir);

  return entries
    .filter((name) => {
      if (!name.toLowerCase().endsWith(".vtt")) return false;
      return name === `${base}.vtt` || name.startsWith(`${base}.`);
    })
    .sort()
    .map((name) => join(dir, name));
}

async function embedLyricsWithFfmpeg(
  ffmpegBin: string,
  audioFilePath: string,
  lyricsText: string,
): Promise<boolean> {
  const ext = extname(audioFilePath).toLowerCase();
  if (!COMPATIBLE_AUDIO_EXTENSIONS.has(ext)) {
    return false;
  }

  const tempPath = join(
    dirname(audioFilePath),
    `.${basename(audioFilePath, ext)}.lyrics-tmp${ext}`,
  );

  const args = ["-y", "-i", audioFilePath, "-map", "0", "-c", "copy"];
  if (ext === ".mp3") {
    args.push("-id3v2_version", "3", "-metadata", `lyrics=${lyricsText}`);
  } else {
    args.push("-metadata", `lyrics=${lyricsText}`);
  }
  args.push(tempPath);

  try {
    await execFileAsync(ffmpegBin, args, { windowsHide: true });
    await rename(tempPath, audioFilePath);
    return true;
  } catch (err) {
    await unlink(tempPath).catch(() => {});
    throw err;
  }
}

export async function processAudioLyrics(
  audioFilePath: string,
  ffmpegBin: string,
  onLog?: (line: string) => void,
): Promise<string | undefined> {
  const vttFiles = await findSubtitleFiles(audioFilePath);
  if (vttFiles.length === 0) return undefined;

  // Use the first matching subtitle file for the sidecar .lrc and embedded tag
  const primaryVtt = vttFiles[0];
  if (!primaryVtt) return undefined;

  const vttContent = await readFile(primaryVtt, "utf8");
  const lrcContent = vttToLrc(vttContent);
  if (!lrcContent) return undefined;

  const ext = extname(audioFilePath);
  const lrcPath = join(
    dirname(audioFilePath),
    `${basename(audioFilePath, ext)}.lrc`,
  );
  await writeFile(lrcPath, `${lrcContent}\n`, "utf8");
  onLog?.(`[Lyrics] Saved synced lyrics to ${lrcPath}`);

  // Clean up downloaded .vtt subtitle files
  for (const vttFile of vttFiles) {
    await unlink(vttFile).catch(() => {});
  }

  // Embed into compatible audio containers
  const audioExt = ext.toLowerCase();
  if (COMPATIBLE_AUDIO_EXTENSIONS.has(audioExt)) {
    try {
      await embedLyricsWithFfmpeg(ffmpegBin, audioFilePath, lrcContent);
      onLog?.(
        `[Lyrics] Embedded synced lyrics into ${basename(audioFilePath)}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onLog?.(`[Lyrics] Warning: failed to embed lyrics (${msg})`);
    }
  } else {
    onLog?.(`[Lyrics] Skipping embed for unsupported container (${audioExt})`);
  }

  return lrcPath;
}

function parseFfmetadataLyrics(ffmetadata: string): string | null {
  const lines = ffmetadata.replace(/\r\n/g, "\n").split("\n");
  let collecting = false;
  const collected: string[] = [];

  for (const line of lines) {
    if (!collecting) {
      const match =
        /^(?:lyrics|LYRICS|USLT|unsyncedlyrics)(?:-[a-z]{2,3})?=(.*)$/i.exec(
          line,
        );
      if (match) {
        const value = match[1] ?? "";
        if (value.endsWith("\\")) {
          collected.push(value.slice(0, -1));
          collecting = true;
        } else {
          collected.push(value);
          break;
        }
      }
    } else if (line.endsWith("\\")) {
      collected.push(line.slice(0, -1));
    } else {
      collected.push(line);
      break;
    }
  }

  if (collected.length === 0) return null;
  const text = collected
    .join("\n")
    .replace(/\\=/g, "=")
    .replace(/\\;/g, ";")
    .replace(/\\#/g, "#")
    .replace(/\\\\/g, "\\")
    .trim();
  return text || null;
}

export async function readLyricsForAudio(
  audioFilePath: string,
  ffmpegBin: string,
): Promise<string | null> {
  const ext = extname(audioFilePath);
  const lrcPath = join(
    dirname(audioFilePath),
    `${basename(audioFilePath, ext)}.lrc`,
  );
  if (existsSync(lrcPath)) {
    const content = await readFile(lrcPath, "utf8");
    const trimmed = content.trim();
    if (trimmed) return trimmed;
  }

  try {
    const { stdout } = await execFileAsync(
      ffmpegBin,
      ["-v", "error", "-i", audioFilePath, "-f", "ffmetadata", "-"],
      { windowsHide: true, maxBuffer: 1024 * 1024 * 2 },
    );
    return parseFfmetadataLyrics(stdout);
  } catch {
    return null;
  }
}

export class LyricsService extends Context.Service<
  LyricsService,
  {
    readonly processAudioLyrics: (
      audioFilePath: string,
      ffmpegBin: string,
      onLog?: (line: string) => void,
    ) => Effect.Effect<string | undefined, unknown>;
    readonly readLyricsForAudio: (
      audioFilePath: string,
      ffmpegBin: string,
    ) => Effect.Effect<string | null, unknown>;
  }
>()("LyricsService") {}

export const LyricsServiceLive = Layer.succeed(LyricsService, {
  processAudioLyrics: (audioFilePath, ffmpegBin, onLog) =>
    Effect.tryPromise({
      try: () => processAudioLyrics(audioFilePath, ffmpegBin, onLog),
      catch: (cause) => cause,
    }),
  readLyricsForAudio: (audioFilePath, ffmpegBin) =>
    Effect.tryPromise({
      try: () => readLyricsForAudio(audioFilePath, ffmpegBin),
      catch: (cause) => cause,
    }),
});
