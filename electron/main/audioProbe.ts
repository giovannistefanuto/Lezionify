import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdir, rename, rm } from 'node:fs/promises'
import * as path from 'node:path'
import { promisify } from 'node:util'
import { getFfmpegPath } from './ffmpegPath'

const execFileAsync = promisify(execFile)

function parseDurationFromStderr(stderr: string): number | null {
  const match = stderr.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/)
  if (match) {
    const hours = parseInt(match[1], 10)
    const minutes = parseInt(match[2], 10)
    const seconds = parseFloat(match[3])
    return hours * 3600 + minutes * 60 + seconds
  }
  return null
}

/**
 * Verifica che il file contenga una traccia audio leggibile da FFmpeg e ne restituisce la durata.
 * Non decodifica l'intero file: adatta a validazione rapida e importazione multiformato.
 */
export async function probeAudioFile(filePath: string): Promise<{ hasAudio: boolean; durationSeconds: number | null }> {
  const ffmpeg = getFfmpegPath()
  let stderr: string
  try {
    const res = await execFileAsync(ffmpeg, ['-hide_banner', '-nostdin', '-i', filePath])
    stderr = res.stderr || ''
  } catch (error: unknown) {
    stderr = error instanceof Error && 'stderr' in error ? String((error as { stderr?: unknown }).stderr) : ''
  }
  const hasAudio = /Stream #\d+:\d+(?:\[[^\]]*\])?(?:\([^)]*\))?:\s*Audio:/i.test(stderr)
  const durationSeconds = hasAudio ? parseDurationFromStderr(stderr) : null
  return { hasAudio, durationSeconds }
}

/**
 * Genera un derivato MP3 riproducibile per formati non riproducibili nativamente da Chromium,
 * lasciando intatto il file audio originale.
 */
export async function transcodeToPlayableMp3(inputPath: string, outputPath: string): Promise<void> {
  const ffmpeg = getFfmpegPath()
  await mkdir(path.dirname(outputPath), { recursive: true })
  const tempPath = `${outputPath}.${randomUUID()}.tmp.mp3`
  try {
    await execFileAsync(ffmpeg, [
      '-nostdin',
      '-y',
      '-i',
      inputPath,
      '-vn',
      '-map',
      '0:a:0',
      '-c:a',
      'libmp3lame',
      '-q:a',
      '2',
      tempPath
    ])
    await rename(tempPath, outputPath)
  } catch (error: unknown) {
    await rm(tempPath, { force: true }).catch(() => {})
    throw new Error(`Impossibile preparare l'audio per la riproduzione: ${error instanceof Error ? error.message : String(error)}`, { cause: error })
  }
}
