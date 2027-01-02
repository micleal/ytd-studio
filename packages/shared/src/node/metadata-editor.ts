import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import { basename, dirname, extname, join, parse, resolve } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface EditableSubtitle {
  name: string;
  language: string;
  content: string;
  source?: "sidecar" | "embedded";
  streamIndex?: number;
  editable?: boolean;
}

interface ProbeSubtitle {
  index: number;
  codec_name?: string;
  tags?: Record<string, string>;
}

function ffprobePath(ffmpegBin: string): string {
  return ffmpegBin.replace(
    /ffmpeg(\.exe)?$/i,
    (_match, extension: string | undefined) => `ffprobe${extension ?? ""}`,
  );
}

export async function readEditableMetadata(
  filePath: string,
  ffmpegBin: string,
): Promise<{ tags: Record<string, string>; subtitles: EditableSubtitle[] }> {
  const mediaPath = resolve(filePath);
  const { stdout } = await execFileAsync(
    ffmpegBin,
    [
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      mediaPath,
      "-f",
      "ffmetadata",
      "-",
    ],
    { windowsHide: true, maxBuffer: 2 * 1024 * 1024 },
  );
  const tags: Record<string, string> = {};
  for (const line of stdout.split(/\r?\n/)) {
    const index = line.indexOf("=");
    if (index > 0 && !line.startsWith(";") && !line.startsWith("#"))
      tags[line.slice(0, index)] = line.slice(index + 1);
  }
  const dir = dirname(mediaPath);
  const stem = parse(mediaPath).name.toLowerCase();
  const names = await fs.readdir(dir);
  const sidecars = await Promise.all(
    names
      .filter(
        (name) =>
          parse(name).name.toLowerCase().startsWith(`${stem}.`) &&
          /\.(srt|vtt|ass|ssa|lrc)$/i.test(name),
      )
      .map(async (name) => ({
        name,
        language:
          parse(name)
            .name.slice(stem.length + 1)
            .split(".")[0] || "und",
        content: await fs.readFile(join(dir, name), "utf8"),
        source: "sidecar" as const,
      })),
  );
  let embedded: EditableSubtitle[] = [];
  try {
    const { stdout: probeOutput } = await execFileAsync(
      ffprobePath(ffmpegBin),
      [
        "-v",
        "error",
        "-select_streams",
        "s",
        "-show_entries",
        "stream=index,codec_name:stream_tags=language,title",
        "-of",
        "json",
        mediaPath,
      ],
      { windowsHide: true, maxBuffer: 2 * 1024 * 1024 },
    );
    const probe = JSON.parse(probeOutput) as { streams?: ProbeSubtitle[] };
    embedded = await Promise.all(
      (probe.streams ?? []).map(async (stream, ordinal) => {
        let content = "";
        let editable = true;
        try {
          const extracted = await execFileAsync(
            ffmpegBin,
            [
              "-hide_banner",
              "-loglevel",
              "error",
              "-i",
              mediaPath,
              "-map",
              `0:${stream.index}`,
              "-c:s",
              "srt",
              "-f",
              "srt",
              "-",
            ],
            { windowsHide: true, maxBuffer: 8 * 1024 * 1024 },
          );
          content = extracted.stdout;
        } catch {
          editable = false;
        }
        const language = stream.tags?.language || "und";
        return {
          name: stream.tags?.title || `Embedded ${language} ${ordinal + 1}`,
          language,
          content,
          source: "embedded" as const,
          streamIndex: stream.index,
          editable,
        };
      }),
    );
  } catch {
    // Keep sidecar editing available if ffprobe cannot read embedded stream details.
  }
  return { tags, subtitles: [...embedded, ...sidecars] };
}

export async function saveEditableMetadata(
  filePath: string,
  ffmpegBin: string,
  tags: Record<string, string>,
  subtitles: EditableSubtitle[],
  embedSubtitles: boolean,
): Promise<void> {
  const mediaPath = resolve(filePath);
  const originalTags = (await readEditableMetadata(mediaPath, ffmpegBin)).tags;
  const dir = dirname(mediaPath);
  const stem = parse(mediaPath).name;
  const existing = (await fs.readdir(dir)).filter(
    (name) =>
      parse(name).name.toLowerCase().startsWith(`${stem.toLowerCase()}.`) &&
      /\.(srt|vtt|ass|ssa|lrc)$/i.test(name),
  );
  const keepNames = new Set<string>();
  const subtitleFiles: (string | null)[] = [];
  for (const [index, subtitle] of subtitles.entries()) {
    if (subtitle.source === "embedded" && subtitle.editable === false) {
      subtitleFiles.push(null);
      continue;
    }
    const language =
      subtitle.language.trim().replace(/[^\p{L}\p{N}_-]/gu, "") ||
      `track-${index + 1}`;
    const extension = extname(subtitle.name).toLowerCase() || ".srt";
    const name = `${stem}.${language}${index ? `-${index + 1}` : ""}${extension}`;
    keepNames.add(name.toLowerCase());
    const target = join(dir, name);
    subtitleFiles.push(target);
    await fs.writeFile(target, subtitle.content, "utf8");
  }
  for (const name of existing)
    if (!keepNames.has(name.toLowerCase()))
      await fs.rm(join(dir, name), { force: true });
  const temporary = join(dir, `.${stem}.metadata-edit${extname(mediaPath)}`);
  const backup = join(dir, `.${stem}.metadata-backup${extname(mediaPath)}`);
  const args = ["-hide_banner", "-loglevel", "error", "-y", "-i", mediaPath];
  const preservedEmbedded = embedSubtitles
    ? subtitles.filter(
        (track) =>
          track.source === "embedded" &&
          track.editable === false &&
          track.streamIndex !== undefined,
      )
    : [];
  const embedded = embedSubtitles
    ? subtitles.filter(
        (track) => track.content.trim() && track.editable !== false,
      )
    : [];
  const externalFiles = embedded
    .map((track) => subtitleFiles[subtitles.indexOf(track)])
    .filter((path): path is string => path !== null);
  for (const path of externalFiles) args.push("-i", path);
  args.push("-map", "0", "-map", "-0:s", "-c", "copy");
  for (const track of preservedEmbedded)
    args.push("-map", `0:${track.streamIndex}`);
  for (let index = 0; index < externalFiles.length; index += 1)
    args.push("-map", `${index + 1}:s?`);
  for (const [key, value] of Object.entries(tags)) {
    const cleanKey = key.trim();
    if (cleanKey && /^[\w.-]+$/.test(cleanKey))
      args.push("-metadata", `${cleanKey}=${value}`);
  }
  for (const key of Object.keys(originalTags))
    if (!(key in tags)) args.push("-metadata", `${key}=`);
  if (externalFiles.length && /\.mp4$|\.m4v$|\.mov$/i.test(mediaPath)) {
    for (let index = 0; index < externalFiles.length; index += 1)
      args.push(`-c:s:${preservedEmbedded.length + index}`, "mov_text");
  }
  args.push(temporary);
  try {
    await execFileAsync(ffmpegBin, args, {
      windowsHide: true,
      maxBuffer: 4 * 1024 * 1024,
    });
    await fs.rename(mediaPath, backup);
    await fs.rename(temporary, mediaPath);
    await fs.rm(backup, { force: true });
  } catch (error) {
    await fs.rm(temporary, { force: true });
    try {
      await fs.access(backup);
      await fs.rename(backup, mediaPath);
    } catch {
      // Keep the original error if there was no backup to restore.
    }
    const code = (error as NodeJS.ErrnoException | undefined)?.code;
    if (code === "EBUSY" || code === "EPERM" || code === "EACCES") {
      throw new Error(
        "This file is currently in use or locked by another app (for example, the media player). Close it and try saving again.",
        { cause: error },
      );
    }
    throw error;
  }
}

export function metadataEditorTitle(filePath: string): string {
  return `Edit ${basename(filePath)}`;
}
