export const KNOWN_AUDIO_EXTENSIONS = [
  '.mp3',
  '.wav',
  '.m4a',
  '.aac',
  '.ogg',
  '.opus',
  '.flac',
  '.wma',
  '.webm',
  '.amr',
  '.aiff',
  '.aif',
  '.m4b',
  '.mp2',
  '.oga',
  '.caf',
  '.ac3',
  '.3gp',
  '.mka'
] as const

export const AUDIO_DIALOG_EXTENSIONS: string[] = KNOWN_AUDIO_EXTENSIONS.map(ext => ext.slice(1))

const KNOWN_AUDIO_SET = new Set<string>(KNOWN_AUDIO_EXTENSIONS)

const NON_AUDIO_EXTENSIONS = new Set([
  '.txt', '.md', '.pdf', '.json', '.yaml', '.yml', '.xml', '.csv', '.html', '.htm',
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.ico',
  '.zip', '.rar', '.7z', '.tar', '.gz',
  '.exe', '.dll', '.msi', '.bat', '.cmd', '.ps1', '.sh',
  '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.js', '.ts', '.tsx', '.jsx', '.css', '.py', '.java', '.c', '.cpp', '.h'
])

export const CHROMIUM_NATIVE_AUDIO_MIME: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.m4b': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.flac': 'audio/flac',
  '.webm': 'audio/webm'
}

export const GEMINI_DIRECT_AUDIO_MIME: Record<string, string> = {
  '.mp3': 'audio/mp3',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.aiff': 'audio/aiff',
  '.aif': 'audio/aiff'
}

export function normalizedExtension(filePathOrName: string): string {
  const clean = filePathOrName.trim().toLowerCase()
  const slash = Math.max(clean.lastIndexOf('/'), clean.lastIndexOf('\\'))
  const base = slash >= 0 ? clean.slice(slash + 1) : clean
  const dot = base.lastIndexOf('.')
  if (dot <= 0) return ''
  return base.slice(dot)
}

export function isKnownAudioExtension(filePathOrName: string): boolean {
  const ext = filePathOrName.startsWith('.') && !filePathOrName.includes('/') && !filePathOrName.includes('\\')
    ? filePathOrName.toLowerCase()
    : normalizedExtension(filePathOrName)
  return KNOWN_AUDIO_SET.has(ext)
}

/** True for known audio formats or arbitrary safe extensions to be probed by FFmpeg. */
export function isAudioCandidateFile(filePathOrName: string): boolean {
  const ext = normalizedExtension(filePathOrName)
  if (!ext || !/^\.[a-z0-9]{1,8}$/.test(ext)) return false
  if (KNOWN_AUDIO_SET.has(ext)) return true
  return !NON_AUDIO_EXTENSIONS.has(ext)
}

export function audioMimeTypeForPlayback(filePathOrName: string): string | null {
  const ext = normalizedExtension(filePathOrName)
  return CHROMIUM_NATIVE_AUDIO_MIME[ext] ?? null
}

export function geminiDirectAudioMime(filePathOrName: string): string | null {
  const ext = normalizedExtension(filePathOrName)
  return GEMINI_DIRECT_AUDIO_MIME[ext] ?? null
}

export function stripAudioExtension(fileName: string): string {
  const ext = normalizedExtension(fileName)
  return ext && KNOWN_AUDIO_SET.has(ext) ? fileName.slice(0, -ext.length) : fileName
}
