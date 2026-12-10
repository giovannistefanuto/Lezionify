export interface MusicTrack {
  start: number
  title: string
}

export interface MusicCompilation {
  videoId: string
  title: string
  tracks: MusicTrack[]
  custom?: boolean
  thumbnailUrl?: string
  addedAt?: string
}

const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/
const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be'
])

export function parseYoutubeVideoId(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const trimmed = input.trim()
  if (!trimmed || trimmed.length > 2048) return null
  if (YOUTUBE_ID_PATTERN.test(trimmed)) return trimmed

  let parsed: URL
  try {
    const candidate = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`
    parsed = new URL(candidate)
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
  const host = parsed.hostname.toLowerCase()
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) return null

  const segments = parsed.pathname.split('/').filter(Boolean)
  let id: string | null = null
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    id = segments[0] ?? null
  } else if (segments[0] === 'watch') {
    id = parsed.searchParams.get('v')
  } else if (
    segments[0] === 'shorts' ||
    segments[0] === 'live' ||
    segments[0] === 'embed'
  ) {
    id = segments[1] ?? null
  }
  return id && YOUTUBE_ID_PATTERN.test(id) ? id : null
}

export function youtubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
}

export function formatMusicTimestamp(seconds: number): string {
  return `${Math.floor(seconds / 3600) ? `${Math.floor(seconds / 3600)}:` : ''}${Math.floor((seconds / 60) % 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`
}

export function validateMusicTracks(value: unknown): asserts value is MusicTrack[] {
  if (!Array.isArray(value) || value.length > 200)
    throw new Error('Massimo 200 tracce per video.')
  let previous = -1
  for (const item of value) {
    if (
      !item ||
      typeof item.title !== 'string' ||
      !item.title.trim() ||
      item.title.length > 240 ||
      !Number.isInteger(item.start) ||
      item.start < 0 ||
      item.start > 86400 ||
      item.start <= previous
    )
      throw new Error(
        'Inserisci titoli e timestamp validi in ordine crescente, senza duplicati (massimo 24 ore).'
      )
    previous = item.start
  }
}

export function parseMusicTracks(text: string): MusicTrack[] {
  if (text.length > 60000) throw new Error('Elenco troppo lungo.')
  const tracks = text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      const match = line.match(
        /^\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s+(.+?)\s*$/
      )
      if (!match || Number(match[2]) > 59 || Number(match[3]) > 59)
        throw new Error(
          'Formato richiesto: 00:00 Titolo, oppure 1:00:00 Titolo.'
        )
      return {
        start:
          Number(match[1] || 0) * 3600 +
          Number(match[2]) * 60 +
          Number(match[3]),
        title: match[4]
      }
    })
  validateMusicTracks(tracks)
  return tracks
}

export function compilationUrl(videoId: unknown, start: unknown): string {
  if (
    typeof videoId !== 'string' ||
    !YOUTUBE_ID_PATTERN.test(videoId) ||
    typeof start !== 'number' ||
    !Number.isInteger(start) ||
    start < 0 ||
    start > 86400
  )
    throw new Error('Video o timestamp non valido.')
  return `https://www.youtube.com/watch?v=${videoId}&t=${start}s`
}
