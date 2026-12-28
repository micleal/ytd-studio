import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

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
