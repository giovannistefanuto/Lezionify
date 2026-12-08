import { describe, expect, it } from 'vitest'
import type { Lecture } from '../../shared/archive'
import {
  hasSavedReadingPosition,
  readLastStudyHistory,
  recordLastStudy,
  removeLastStudy,
  resolveResumeTarget
} from '../../src/utils/lastStudy'

function makeStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
    removeItem: (key: string) => {
      map.delete(key)
    }
  }
}

function makeLecture(overrides: Partial<Lecture> = {}): Lecture {
  return {
    id: 'lec-1',
    courseCode: 'SO',
    title: 'Scheduling',
    audioFileName: 'lezione.mp3',
    transcriptFileName: 'lezione.txt',
    markdownFileName: 'lezione.md',
    markdownEnFileName: 'lezione.en.md',
    status: 'transcript-available',
    studyStatus: 'in-corso',
    importedAt: '2026-12-01T10:00:00.000Z',
    recordedAt: '2026-12-01T09:00:00.000Z',
    ...overrides
  }
}

describe('lastStudy persistence and resolution', () => {
  it('records, deduplicates, orders by recency, and removes entries', () => {
    const store = makeStorage()
    recordLastStudy({ lectureId: 'a', language: 'it', updatedAt: 100 }, store)
    recordLastStudy({ lectureId: 'b', language: 'en', updatedAt: 200 }, store)
    recordLastStudy({ lectureId: 'a', language: 'en', updatedAt: 300 }, store)

    expect(readLastStudyHistory(store)).toEqual([
      { lectureId: 'a', language: 'en', updatedAt: 300 },
      { lectureId: 'b', language: 'en', updatedAt: 200 }
    ])

    removeLastStudy('a', store)
    expect(readLastStudyHistory(store)).toEqual([
      { lectureId: 'b', language: 'en', updatedAt: 200 }
    ])
  })

  it('resolves the most recent valid lecture with language and saved reading position', () => {
    const store = makeStorage()
    store.setItem('lezionify.reading.v1:notes:lec-2:en', JSON.stringify({ fingerprint: 'x', page: 3, y: 120, x: 0 }))
    const history = [
      { lectureId: 'deleted', language: 'it' as const, updatedAt: 400 },
      { lectureId: 'archived', language: 'it' as const, updatedAt: 350 },
      { lectureId: 'no-md', language: 'it' as const, updatedAt: 300 },
      { lectureId: 'lec-2', language: 'en' as const, updatedAt: 250 }
    ]
    const lectures = [
      makeLecture({ id: 'archived', courseCode: 'OLD' }),
      makeLecture({ id: 'no-md', markdownFileName: null, markdownEnFileName: null }),
      makeLecture({ id: 'lec-2', courseCode: 'SO' })
    ]

    const target = resolveResumeTarget(history, lectures, new Set(['OLD']), store)
    expect(target?.lecture.id).toBe('lec-2')
    expect(target?.language).toBe('en')
    expect(target?.hasPosition).toBe(true)
    expect(hasSavedReadingPosition('lec-2', 'en', store)).toBe(true)
  })

  it('falls back to IT if EN markdown is no longer present', () => {
    const store = makeStorage()
    const history = [{ lectureId: 'lec-1', language: 'en' as const, updatedAt: 500 }]
    const lectures = [makeLecture({ id: 'lec-1', markdownFileName: 'a.md', markdownEnFileName: null })]

    const target = resolveResumeTarget(history, lectures, new Set(), store)
    expect(target?.language).toBe('it')
    expect(target?.hasPosition).toBe(false)
  })
})
