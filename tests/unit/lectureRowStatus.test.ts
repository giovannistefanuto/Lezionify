import { describe, expect, it } from 'vitest'
import type { Lecture } from '../../shared/archive'
import { describeLectureMaterial, describeLectureStudy } from '../../src/utils/lectureRowStatus'

function makeLecture(overrides: Partial<Lecture> = {}): Lecture {
  return {
    id: 'lec-1',
    courseCode: 'SO',
    title: 'Processi',
    audioFileName: 'lezione.mp3',
    transcriptFileName: null,
    markdownFileName: null,
    markdownEnFileName: null,
    status: 'audio-only',
    studyStatus: 'da-studiare',
    importedAt: '2026-12-01T10:00:00.000Z',
    recordedAt: '2026-12-01T09:00:00.000Z',
    ...overrides
  }
}

describe('describeLectureMaterial', () => {
  it('distinguishes bilingual ready material from IT-only missing ENG', () => {
    const both = describeLectureMaterial(makeLecture({
      status: 'transcript-available',
      markdownFileName: 'a.md',
      markdownEnFileName: 'a.en.md'
    }))
    expect(both.code).toBe('IT/ENG')
    expect(both.note).toBeNull()
    expect(both.cls).toBe('pipeline-md')

    const itOnly = describeLectureMaterial(makeLecture({
      status: 'transcript-available',
      markdownFileName: 'a.md',
      markdownEnFileName: null
    }))
    expect(itOnly.code).toBe('IT')
    expect(itOnly.note).toBe('ENG mancante')
    expect(itOnly.cls).toBe('pipeline-partial')
  })

  it('surfaces outdated ENG, failed exam notes, EN-only, transcript-only, audio-only, and missing audio', () => {
    expect(describeLectureMaterial(makeLecture({
      markdownFileName: 'a.md',
      markdownEnFileName: 'a.en.md',
      markdownEnNeedsUpdate: true
    })).note).toBe('ENG da aggiornare')

    expect(describeLectureMaterial(makeLecture({
      markdownFileName: 'a.md',
      markdownEnFileName: 'a.en.md',
      examNotesStatus: 'failed'
    })).note).toBe('Note esame?')

    const enOnly = describeLectureMaterial(makeLecture({ markdownEnFileName: 'a.en.md' }))
    expect(enOnly.code).toBe('ENG')
    expect(enOnly.note).toBe('IT mancante')

    const txt = describeLectureMaterial(makeLecture({ status: 'transcript-available' }))
    expect(txt.code).toBe('TXT')
    expect(txt.note).toBe('Dispensa mancante')

    const audio = describeLectureMaterial(makeLecture())
    expect(audio.code).toBe('Audio')
    expect(audio.note).toBe('Solo audio')

    const missing = describeLectureMaterial(makeLecture({ missingAudio: true }))
    expect(missing.code).toBe('Audio mancante')
    expect(missing.cls).toBe('pipeline-error')
  })
})

describe('describeLectureStudy', () => {
  it('returns clear short visible labels while keeping accessible labels and tooltips', () => {
    expect(describeLectureStudy('da-studiare')).toEqual({
      cls: 'badge-todo',
      visibleLabel: 'Da studiare',
      accessibleLabel: 'Stato: Da studiare',
      tooltip: 'Stato di studio: Da studiare'
    })
    expect(describeLectureStudy('in-corso')).toEqual({
      cls: 'badge-inprogress',
      visibleLabel: 'In corso',
      accessibleLabel: 'Stato: In corso',
      tooltip: 'Stato di studio: In corso'
    })
    expect(describeLectureStudy('completata')).toEqual({
      cls: 'badge-done',
      visibleLabel: 'Studiata',
      accessibleLabel: 'Stato: Completata',
      tooltip: 'Stato di studio: Completata'
    })
  })
})
