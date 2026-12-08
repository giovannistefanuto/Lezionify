import type { Lecture } from '../../shared/archive'

const LAST_STUDY_KEY = 'lezionify.last-study.v1'
const READING_PREFIX = 'lezionify.reading.v1:'
const MAX_ENTRIES = 12

export interface LastStudyEntry {
  lectureId: string
  language: 'it' | 'en'
  updatedAt: number
}

export interface ResumeStudyTarget {
  lecture: Lecture
  language: 'it' | 'en'
  hasPosition: boolean
  updatedAt: number
}

function getStorage(storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null) {
  if (storage !== undefined) return storage
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

export function readLastStudyHistory(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): LastStudyEntry[] {
  const store = getStorage(storage)
  if (!store) return []
  try {
    const raw = store.getItem(LAST_STUDY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is LastStudyEntry =>
          Boolean(item) &&
          typeof item.lectureId === 'string' &&
          item.lectureId.length > 0 &&
          (item.language === 'it' || item.language === 'en') &&
          typeof item.updatedAt === 'number' &&
          Number.isFinite(item.updatedAt)
      )
      .slice(0, MAX_ENTRIES)
  } catch {
    return []
  }
}

export function recordLastStudy(
  entry: { lectureId: string; language: 'it' | 'en'; updatedAt?: number },
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): LastStudyEntry[] {
  const now = entry.updatedAt ?? Date.now()
  const next: LastStudyEntry = {
    lectureId: entry.lectureId,
    language: entry.language,
    updatedAt: now
  }
  const current = readLastStudyHistory(storage).filter((item) => item.lectureId !== entry.lectureId)
  const updated = [next, ...current].slice(0, MAX_ENTRIES)
  const store = getStorage(storage)
  if (store) {
    try {
      store.setItem(LAST_STUDY_KEY, JSON.stringify(updated))
    } catch {
      // ignore quota / private mode errors
    }
  }
  return updated
}

export function removeLastStudy(
  lectureId: string,
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): LastStudyEntry[] {
  const updated = readLastStudyHistory(storage).filter((item) => item.lectureId !== lectureId)
  const store = getStorage(storage)
  if (store) {
    try {
      store.setItem(LAST_STUDY_KEY, JSON.stringify(updated))
    } catch {
      // ignore storage errors
    }
  }
  return updated
}

export function hasSavedReadingPosition(
  lectureId: string,
  language: 'it' | 'en',
  storage?: Pick<Storage, 'getItem'> | null
): boolean {
  const store = getStorage(storage as Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null | undefined)
  if (!store) return false
  try {
    return Boolean(store.getItem(`${READING_PREFIX}notes:${lectureId}:${language}`))
  } catch {
    return false
  }
}

export function resolveResumeTarget(
  history: LastStudyEntry[],
  lectures: Lecture[],
  archivedCourseCodes: ReadonlySet<string> = new Set(),
  storage?: Pick<Storage, 'getItem'> | null
): ResumeStudyTarget | null {
  if (!history.length || !lectures.length) return null
  const byId = new Map(lectures.map((lecture) => [lecture.id, lecture]))

  for (const entry of history) {
    const lecture = byId.get(entry.lectureId)
    if (!lecture) continue
    if (lecture.courseCode && archivedCourseCodes.has(lecture.courseCode)) continue
    if (!lecture.markdownFileName && !lecture.markdownEnFileName) continue

    const language: 'it' | 'en' =
      entry.language === 'en' && lecture.markdownEnFileName
        ? 'en'
        : lecture.markdownFileName
          ? 'it'
          : 'en'

    return {
      lecture,
      language,
      hasPosition: hasSavedReadingPosition(lecture.id, language, storage),
      updatedAt: entry.updatedAt
    }
  }

  return null
}
