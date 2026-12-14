import { execFile } from 'child_process'
import { readdir, readFile } from 'fs/promises'
import { basename, dirname, extname, join, resolve } from 'path'
import { promisify } from 'util'
import type { PlayerSubtitleTrack } from '@ytd/shared'

const execFileAsync = promisify(execFile)

export const SUBTITLE_EXTENSIONS = new Set(['.vtt', '.srt', '.ass', '.ssa'])

const TEXT_SUBTITLE_CODECS = new Set([
  'mov_text',
  'tx3g',
  'subrip',
  'srt',
  'ass',
  'ssa',
  'webvtt',
  'vtt',
  'text',
  'eia_608',
  'cc_dec',
  'microdvd',
  'jacosub',
  'mpl2',
  'pjs',
  'realtext',
  'sami',
  'stl',
  'subviewer',
  'subviewer1',
  'vplayer'
])
const PGS_SUBTITLE_CODECS = new Set(['hdmv_pgs_subtitle', 'pgs'])

const ISO_639_2_TO_1: Record<string, string> = {
  ara: 'ar',
  chi: 'zh',
  zho: 'zh',
  ces: 'cs',
  cze: 'cs',
  dan: 'da',
  deu: 'de',
  ger: 'de',
  dut: 'nl',
  nld: 'nl',
  ell: 'el',
  gre: 'el',
  eng: 'en',
  fin: 'fi',
  fra: 'fr',
  fre: 'fr',
  heb: 'he',
  hin: 'hi',
  hun: 'hu',
  ind: 'id',
  ita: 'it',
  jpn: 'ja',
  kor: 'ko',
  msa: 'ms',
  may: 'ms',
  nob: 'nb',
  nor: 'no',
  pol: 'pl',
  por: 'pt',
  ron: 'ro',
  rum: 'ro',
  rus: 'ru',
  spa: 'es',
  swe: 'sv',
  tha: 'th',
  tur: 'tr',
  ukr: 'uk',
  vie: 'vi'
}

const languageNames = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' })
  } catch {
    return null
  }
})()

export function formatLanguageLabel(rawTag: string): string {
  const cleaned = rawTag.trim()
  if (!cleaned || cleaned.toLowerCase() === 'und') {
    return 'Unknown'
  }

  const normalized = ISO_639_2_TO_1[cleaned.toLowerCase()] ?? cleaned
  if (languageNames) {
    try {
      const display = languageNames.of(normalized)
      if (display && display.toLowerCase() !== normalized.toLowerCase()) {
        return display
      }
    } catch {
      // Fall back to raw tag when BCP-47 parsing rejects custom tags like "orig"
    }
  }
  return cleaned
}

function buildSubtitleLabel(
  language: string,
  title: string | undefined,
  fallbackIndex: number
): string {
  const cleanTitle = title?.trim()
  const isGenericHandler =
    !cleanTitle || /^(subtitlehandler|gpac iso subtitle handler)$/i.test(cleanTitle)

  if (!isGenericHandler && cleanTitle) {
    return cleanTitle
  }

  if (language && language.toLowerCase() !== 'und') {
    return formatLanguageLabel(language)
  }

  return `Subtitle ${fallbackIndex}`
}

interface ProbedStream {
  streamIndex: number
  language: string
  codec: string
  title?: string
  format: 'text' | 'pgs'
}

export function parseFfmpegSubtitleStreams(stderr: string): ProbedStream[] {
  const lines = stderr.split(/\r?\n/)
  const streams: ProbedStream[] = []
  let current: ProbedStream | null = null
  let inMetadata = false

  for (const line of lines) {
    const streamMatch = line.match(
      /^\s*Stream\s+#0:(\d+)(?:\[[^\]]+\])?(?:\(([^)]+)\))?:\s*Subtitle:\s*([^\s(,]+)/i
    )
    if (streamMatch) {
      if (current) {
        streams.push(current)
      }
      current = {
        streamIndex: Number(streamMatch[1]),
        language: streamMatch[2]?.trim() || 'und',
        codec: streamMatch[3].trim().toLowerCase(),
        format: 'text'
      }
      inMetadata = false
      continue
    }

    if (/^\s*Stream\s+#/i.test(line) || /^\S/.test(line)) {
      if (current) {
        streams.push(current)
        current = null
      }
      inMetadata = false
      continue
    }

    if (!current) continue

    if (/^\s*Metadata:\s*$/i.test(line)) {
      inMetadata = true
      continue
    }

    if (inMetadata) {
      const metaMatch = line.match(/^\s+([a-zA-Z0-9_-]+)\s*:\s*(.+)$/)
      if (metaMatch) {
        const key = metaMatch[1].toLowerCase()
        const value = metaMatch[2].trim()
        if (key === 'title' && value) {
          current.title = value
        } else if (key === 'language' && value && current.language === 'und') {
          current.language = value
        }
      } else if (!/^\s{4,}/.test(line)) {
        inMetadata = false
      }
    }
  }

  if (current) {
    streams.push(current)
  }

  return streams
    .filter((s) => TEXT_SUBTITLE_CODECS.has(s.codec) || PGS_SUBTITLE_CODECS.has(s.codec))
    .map((s) => ({
      ...s,
      format: PGS_SUBTITLE_CODECS.has(s.codec) ? ('pgs' as const) : ('text' as const)
    }))
}

async function runFfmpegProbeStderr(ffmpegBin: string, filePath: string): Promise<string> {
  try {
    const res = await execFileAsync(ffmpegBin, ['-hide_banner', '-i', filePath], {
      windowsHide: true,
      maxBuffer: 1024 * 1024 * 4
    })
    return res.stderr || ''
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'stderr' in err &&
      typeof (err as { stderr: unknown }).stderr === 'string'
    ) {
      return (err as { stderr: string }).stderr
    }
    return ''
  }
}

export function convertSrtToVtt(srtContent: string): string {
  const normalized = srtContent
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')

  const converted = normalized.replace(
    /^(\d{1,2}:)?(\d{2}:\d{2}),(\d{3})(\s*-->\s*)(\d{1,2}:)?(\d{2}:\d{2}),(\d{3})(.*)$/gm,
    (_m, h1 = '', m1, ms1, arrow, h2 = '', m2, ms2, rest = '') =>
      `${h1}${m1}.${ms1}${arrow}${h2}${m2}.${ms2}${rest}`
  )

  return `WEBVTT\n\n${converted.trim()}\n`
}

export function buildSidecarSubtitleTrack(
  subtitlePath: string,
  mediaProtocol: string,
  videoStem?: string
): PlayerSubtitleTrack {
  const resolved = resolve(subtitlePath)
  const ext = extname(resolved)
  const fileStem = basename(resolved, ext)

  let rawLang = ''
  if (videoStem && fileStem.length > videoStem.length) {
    rawLang = fileStem.slice(videoStem.length).replace(/^[._-]+/, '')
  } else {
    const parts = fileStem.split('.')
    if (parts.length > 1) {
      rawLang = parts[parts.length - 1]
    }
  }

  const language = rawLang || 'und'
  const label = rawLang ? formatLanguageLabel(rawLang) : basename(resolved, ext)

  return {
    id: `sidecar:${resolved}`,
    label,
    language,
    src: `${mediaProtocol}://local/subtitle?path=${encodeURIComponent(resolved)}`,
    source: 'sidecar'
  }
}

export async function discoverSubtitlesForVideo(
  videoPath: string,
  ffmpegBin: string,
  mediaProtocol: string,
  allowedSubtitlePaths: Set<string>
): Promise<PlayerSubtitleTrack[]> {
  const resolvedVideo = resolve(videoPath)
  const tracks: PlayerSubtitleTrack[] = []

  // 1. Embedded subtitle streams via ffmpeg
  const stderr = await runFfmpegProbeStderr(ffmpegBin, resolvedVideo)
  const embedded = parseFfmpegSubtitleStreams(stderr)
  embedded.forEach((stream, idx) => {
    const label = buildSubtitleLabel(stream.language, stream.title, idx + 1)
    tracks.push({
      id: `embedded:${stream.streamIndex}`,
      label,
      language: stream.language,
      src: `${mediaProtocol}://local/subtitle?path=${encodeURIComponent(resolvedVideo)}&stream=${stream.streamIndex}${stream.format === 'pgs' ? '&format=pgs' : ''}`,
      source: 'embedded',
      ...(stream.format === 'pgs' ? { format: 'pgs' as const } : {})
    })
  })

  // 2. Sidecar subtitle files in the same directory
  try {
    const dir = dirname(resolvedVideo)
    const videoStem = basename(resolvedVideo, extname(resolvedVideo))
    const entries = await readdir(dir, { withFileTypes: true })

    for (const entry of entries) {
      if (!entry.isFile()) continue
      const ext = extname(entry.name).toLowerCase()
      if (!SUBTITLE_EXTENSIONS.has(ext)) continue

      const subStem = basename(entry.name, extname(entry.name))
      const matchesVideo =
        subStem === videoStem ||
        subStem.startsWith(`${videoStem}.`) ||
        subStem.startsWith(`${videoStem}_`) ||
        subStem.startsWith(`${videoStem}-`)

      if (!matchesVideo) continue

      const subPath = resolve(join(dir, entry.name))
      allowedSubtitlePaths.add(subPath)
      tracks.push(buildSidecarSubtitleTrack(subPath, mediaProtocol, videoStem))
    }
  } catch {
    // Directory scan failure is non-fatal
  }

  return tracks
}

export async function extractPgsSubtitleContent(
  targetPath: string,
  streamIndex: number,
  ffmpegBin: string
): Promise<Buffer> {
  const resolved = resolve(targetPath)
  const { stdout } = await execFileAsync(
    ffmpegBin,
    [
      '-v',
      'error',
      '-i',
      resolved,
      '-map',
      `0:${streamIndex}`,
      '-c:s',
      'copy',
      '-f',
      'sup',
      'pipe:1'
    ],
    { windowsHide: true, encoding: 'buffer', maxBuffer: 1024 * 1024 * 100 }
  )
  return stdout as Buffer
}

export async function extractWebVttContent(
  targetPath: string,
  streamIndex: number | null,
  ffmpegBin: string,
  cache: Map<string, string>
): Promise<string> {
  const resolved = resolve(targetPath)
  const cacheKey = streamIndex !== null ? `${resolved}::stream:${streamIndex}` : resolved
  const cached = cache.get(cacheKey)
  if (cached !== undefined) {
    return cached
  }

  let vttContent: string

  if (streamIndex !== null) {
    const { stdout } = await execFileAsync(
      ffmpegBin,
      ['-v', 'error', '-i', resolved, '-map', `0:${streamIndex}`, '-f', 'webvtt', 'pipe:1'],
      {
        windowsHide: true,
        maxBuffer: 1024 * 1024 * 20
      }
    )
    vttContent = stdout.startsWith('WEBVTT') ? stdout : `WEBVTT\n\n${stdout.trim()}\n`
  } else {
    const ext = extname(resolved).toLowerCase()
    if (ext === '.vtt') {
      vttContent = await readFile(resolved, 'utf-8')
    } else if (ext === '.srt') {
      const raw = await readFile(resolved, 'utf-8')
      vttContent = convertSrtToVtt(raw)
    } else {
      const { stdout } = await execFileAsync(
        ffmpegBin,
        ['-v', 'error', '-i', resolved, '-f', 'webvtt', 'pipe:1'],
        {
          windowsHide: true,
          maxBuffer: 1024 * 1024 * 20
        }
      )
      vttContent = stdout.startsWith('WEBVTT') ? stdout : `WEBVTT\n\n${stdout.trim()}\n`
    }
  }

  if (cache.size >= 50) {
    const oldestKey = cache.keys().next().value
    if (oldestKey !== undefined) {
      cache.delete(oldestKey)
    }
  }
  cache.set(cacheKey, vttContent)

  return vttContent
}
