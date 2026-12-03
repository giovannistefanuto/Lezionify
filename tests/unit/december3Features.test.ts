import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  nativeImage: {
    createFromBuffer: (buf: Buffer) => ({
      isEmpty: () => buf.length === 0,
      getSize: () => ({ width: 2, height: 2 }),
      toDataURL: () => 'data:image/png;base64,AA==',
      crop: () => ({ toPNG: () => buf })
    })
  }
}))
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pruneConcludedReminders } from '../../shared/reminders'
import { buildQnaPrompt } from '../../shared/qnaPrompt'
import { extractAndStripExamNotes } from '../../shared/pdfExamNotes'
import { validatePdfExportRequest } from '../../shared/pdfExport'
import { preparePdfExport } from '../../electron/main/pdfExport'
import { planCourseQuery } from '../../electron/main/courseRagQuery'
import { mobileProcessingSyncKey } from '../../shared/mobileStatistics'
import { FocusScreenshotService } from '../../electron/main/focusScreenshot'
import type { ArchivePipelineStatus, Lecture, Reminder } from '../../shared/archive'

describe('december 3 features', () => {
  it('prunes completed and expired reminders on startup while keeping active and paused ones', () => {
    const now = Date.parse('2026-12-03T10:00:00.000Z')
    const reminders: Reminder[] = [
      {
        id: 'completed-timer',
        kind: 'timer',
        title: 'Fatto',
        status: 'completed',
        createdAt: '2026-12-03T08:00:00.000Z',
        completedAt: '2026-12-03T08:30:00.000Z',
        durationSeconds: 1800,
        remainingSeconds: 0
      },
      {
        id: 'expired-alarm',
        kind: 'alarm',
        title: 'Scaduta mentre chiusa',
        status: 'active',
        createdAt: '2026-12-03T08:00:00.000Z',
        dueAt: '2026-12-03T09:55:00.000Z'
      },
      {
        id: 'future-alarm',
        kind: 'alarm',
        title: 'Attiva',
        status: 'active',
        createdAt: '2026-12-03T09:00:00.000Z',
        dueAt: '2026-12-03T11:00:00.000Z'
      },
      {
        id: 'paused-timer',
        kind: 'timer',
        title: 'In pausa',
        status: 'paused',
        createdAt: '2026-12-03T09:30:00.000Z',
        durationSeconds: 1500,
        remainingSeconds: 600
      }
    ]
    const kept = pruneConcludedReminders(reminders, now)
    expect(kept.map((r) => r.id)).toEqual(['future-alarm', 'paused-timer'])
  })

  it('keeps Q&A static instructions compact while preserving full context', () => {
    const prompt = buildQnaPrompt({
      courseCode: 'GT',
      lectureTitle: 'Lezione 1',
      thread: {
        id: 't1',
        quote: 'Equilibrio di Nash',
        createdAt: '2026-12-03T10:00:00.000Z',
        messages: [
          { id: 'm1', role: 'user', text: 'Spiega meglio', createdAt: '2026-12-03T10:00:00.000Z' }
        ]
      },
      fullLectureText: 'CONTESTO_LEZIONE',
      responseLength: 'medium',
      searchOnline: true
    })
    expect(prompt.systemInstruction).toContain('CONTESTO_LEZIONE')
    expect(prompt.systemInstruction).toContain('Ricerca online attivata')
    expect(prompt.systemInstruction.length).toBeLessThan(2600)
    expect(prompt.question).toBe('Spiega meglio')
  })

  it('plans project and full-guide course RAG queries as course-wide overviews', () => {
    const plan = planCourseQuery(
      'Tu Spiegami bene tutto quello che devo fare e tutte le informazioni che il prof ha dato sul progetto, gruppi, iscrizione al progetto, consegna. Fammi una guida completa.'
    )
    expect(plan.courseWide).toBe(true)
    expect(plan.teacherEvidence).toBe(true)
    expect(plan.intent).toBe('overview')
  })

  it('saves focus screenshots directly as .png without leaving .tmp files in iCloud folder', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lez-shot-'))
    try {
      const pngBytes = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mP8z8BQz0AEYBxVSF8ABf8C/R6T19kAAAAASUVORK5CYII=',
        'base64'
      )
      const service = new FocusScreenshotService(dir)
      const fakeSender = {
        id: 7,
        capturePage: async () => ({ toPNG: () => pngBytes })
      } as unknown as Electron.WebContents
      const shot = await service.begin(fakeSender)
      await service.save(fakeSender, shot.token, { x: 0, y: 0, width: 2, height: 2 }, pngBytes)
      const files = readdirSync(dir)
      expect(files).toHaveLength(1)
      expect(files[0]).toMatch(/^lezionify-screenshot-[a-f0-9-]+\.png$/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('extracts exam notes while preserving normal notes and supports exclude/summarize in PDF export', async () => {
    const sample = [
      '# Lezione 1',
      '',
      '> [!NOTE]',
      '> Nota didattica normale da conservare.',
      '',
      '## Corpo della Lezione',
      'Testo della lezione.',
      '',
      '> [!NOTE]',
      '> ### Note per l\'Esame e Avvisi del Docente',
      '> - Scadenza progetto 25 gennaio.',
      '',
      '## Indicazioni per l\'esame',
      '- Portare la calcolatrice.'
    ].join('\n')

    const extracted = extractAndStripExamNotes(sample)
    expect(extracted.examNotes).toHaveLength(2)
    expect(extracted.cleanedMarkdown).toContain('Nota didattica normale da conservare.')
    expect(extracted.cleanedMarkdown).not.toContain('Scadenza progetto 25 gennaio.')
    expect(extracted.cleanedMarkdown).not.toContain('Portare la calcolatrice.')

    expect(() =>
      validatePdfExportRequest({
        kind: 'lecture',
        lectureId: 'l1',
        language: 'it',
        examNotesMode: 'summarize'
      })
    ).not.toThrow()

    const lectures: Lecture[] = [
      {
        id: 'l1',
        courseCode: 'GT',
        title: 'Lezione 1',
        importedAt: '2026-12-03T10:00:00.000Z',
        audioFileName: 'a.mp3',
        studyStatus: 'to_study'
      }
    ]
    const consolidate = vi.fn(async () => '## Indicazioni per l\'Esame (Riepilogo)\n- Scadenza 25 gennaio.')
    const doc = await preparePdfExport(
      {
        listLectures: async () => lectures,
        readMarkdown: async () => sample,
        readMarkdownEn: async () => null,
        consolidateExamNotes: consolidate
      },
      { kind: 'lecture', lectureId: 'l1', language: 'it', examNotesMode: 'summarize' }
    )
    expect(consolidate).toHaveBeenCalledTimes(1)
    expect(doc.lectures[0].markdown).not.toContain('Scadenza progetto 25 gennaio.')
    expect(doc.consolidatedExamNotes).toContain('Scadenza 25 gennaio.')
  })

  it('detects every stage or status change in mobileProcessingSyncKey while ignoring updatedAt', () => {
    const base: ArchivePipelineStatus = {
      status: 'running',
      activeStage: 'transcription',
      includeTranslation: true,
      startedAt: '2026-12-03T10:00:00.000Z',
      updatedAt: '2026-12-03T10:01:00.000Z',
      stageSummaries: {
        transcription: { total: 2, pending: 1, running: 1, succeeded: 0, failed: 0, skipped: 0, blocked: 0 },
        notes: { total: 2, pending: 2, running: 0, succeeded: 0, failed: 0, skipped: 0, blocked: 0 },
        translation: { total: 2, pending: 2, running: 0, succeeded: 0, failed: 0, skipped: 0, blocked: 0 }
      },
      queuedImportLectureIds: []
    }
    const key1 = mobileProcessingSyncKey(base)
    const keyOnlyTime = mobileProcessingSyncKey({ ...base, updatedAt: '2026-12-03T10:02:00.000Z' })
    expect(keyOnlyTime).toBe(key1)

    const keyAfterTranscription = mobileProcessingSyncKey({
      ...base,
      activeStage: 'notes',
      stageSummaries: {
        ...base.stageSummaries!,
        transcription: { total: 2, pending: 0, running: 0, succeeded: 2, failed: 0, skipped: 0, blocked: 0 }
      }
    })
    expect(keyAfterTranscription).not.toBe(key1)
  })

  it('expands course RAG context limits, courseWide per-source depth, and freeform Markdown answer citations', async () => {
    const { COURSE_CONTEXT_LIMITS, CourseEvidenceWindow } = await import('../../electron/main/courseRagContext')
    const { CourseRetrieval } = await import('../../electron/main/courseRagIndex')
    const { CourseRagService } = await import('../../electron/main/courseRag')

    expect(COURSE_CONTEXT_LIMITS.passages).toBeGreaterThanOrEqual(36)
    expect(COURSE_CONTEXT_LIMITS.characters).toBeGreaterThanOrEqual(80_000)

    const longPassages = Array.from({ length: 10 }, (_, idx) => ({
      id: `p-proj-${idx}`,
      sourceId: 's-proj',
      offset: idx * 2100,
      text: `Dettaglio progetto ${idx}: ` + 'x'.repeat(2000)
    }))
    const win = new CourseEvidenceWindow([])
    win.replaceWith(
      longPassages.map(passage => ({
        source: { id: 's-proj', title: 'Progetto', kind: 'transcript' as const, version: 'v1', status: 'ready' as const, lectureId: 'l-proj', lectureOrdinal: 1 },
        passage
      }))
    )
    expect(win.values().length).toBe(10)

    const retrieval = new CourseRetrieval([
      {
        id: 's-proj',
        title: 'Linee Guida Progetto',
        kind: 'transcript',
        version: 'v1',
        status: 'ready',
        lectureId: 'l-proj',
        lectureOrdinal: 1,
        provenance: 'original',
        passages: Array.from({ length: 10 }, (_, idx) => ({
          id: `proj-${idx}`,
          sourceId: 's-proj',
          offset: idx * 100,
          text: `progetto iscrizione consegna gruppi scadenza dettaglio ${idx}`
        }))
      },
      ...Array.from({ length: 14 }, (_, idx) => ({
        id: `s-other-${idx}`,
        title: `Teoria ${idx}`,
        kind: 'transcript' as const,
        version: 'v1',
        status: 'ready' as const,
        lectureId: `l-other-${idx}`,
        lectureOrdinal: idx + 2,
        provenance: 'original' as const,
        passages: [{ id: `other-${idx}`, sourceId: `s-other-${idx}`, offset: 0, text: 'progetto' }]
      }))
    ])
    expect(retrieval.fromSource('s-proj').length).toBe(8)
    const searchHits = retrieval.search('progetto iscrizione consegna gruppi', 32, [], [], {
      courseWide: true,
      teacherEvidence: true
    })
    expect(searchHits.filter(hit => hit.source.id === 's-proj').length).toBeGreaterThanOrEqual(4)

    const dir = mkdtempSync(join(tmpdir(), 'lez-rag-freeform-'))
    try {
      const prompts: Record<string, unknown>[] = []
      const rag = new CourseRagService(dir, {
        freeformAnswer: true,
        archiveSources: async () => ({
          missingTranscripts: 0,
          sources: [
            {
              id: 's-proj',
              title: 'Linee Guida Progetto',
              kind: 'transcript',
              version: 'v1',
              status: 'ready',
              lectureId: 'l-proj',
              lectureOrdinal: 1,
              provenance: 'original',
              passages: [
                { id: 'proj-0', sourceId: 's-proj', offset: 0, text: 'Il progetto è obbligatorio e vale per dicembre e febbraio.' },
                { id: 'proj-1', sourceId: 's-proj', offset: 100, text: 'Gruppi da 2 o 3 persone, iscrizione su Moodle.' }
              ]
            }
          ]
        }),
        complete: async prompt => {
          const parsed = JSON.parse(prompt) as Record<string, unknown>
          prompts.push(parsed)
          if (parsed.mode === 'freeform-answer') {
            return '## Dalle fonti del corso\nIl progetto è obbligatorio [proj-0] e i gruppi sono da 2 o 3 persone [proj-1].'
          }
          return JSON.stringify({ action: 'answer', text: 'pronto', passageIds: ['proj-0'] })
        }
      })
      await rag.saveThread('GT', {
        id: 't-freeform',
        title: 'Nuova conversazione',
        messages: [],
        draft: '',
        updatedAt: '2026-12-03T10:00:00.000Z'
      })
      const updated = await rag.ask('GT', 't-freeform', 'Fammi una guida completa sul progetto', 'req-1')
      const assistant = updated.messages.at(-1)!
      expect(prompts.some(p => p.mode === 'freeform-answer' && p.thinkDeeper === true)).toBe(true)
      expect(assistant.text).toContain('I gruppi sono da 2 o 3 persone [2].'.replace('I gruppi', 'i gruppi'))
      expect(assistant.citations?.map(c => c.passage.id)).toEqual(['proj-0', 'proj-1'])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
