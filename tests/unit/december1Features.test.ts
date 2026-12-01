import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { promisify } from 'node:util'
import {
  GEMS_SYSTEM_INSTRUCTION,
  SECTION_DEEP_SYSTEM_INSTRUCTION,
  TRANSLATION_SYSTEM_INSTRUCTION
} from '../../electron/main/gemini'
import { validateMermaidSource } from '../../src/components/MermaidDiagram'
import { localDocumentPace, paragraphModel, type ParagraphSample } from '../../src/utils/paragraphEstimate'
import {
  audioMimeTypeForPlayback,
  geminiDirectAudioMime,
  isAudioCandidateFile,
  isKnownAudioExtension,
  stripAudioExtension
} from '../../shared/audioFormats'
import { makeMobileProcessing } from '../../shared/mobileStatistics'
import { ArchiveService } from '../../electron/main/archive'
import { getFfmpegPath } from '../../electron/main/ffmpegPath'
import { MobileCompanionService } from '../../electron/main/mobileCompanion'
import type { ArchivePipelineStatus } from '../../shared/archive'
import type { MobileStatistics } from '../../shared/mobileStatistics'

const execFileAsync = promisify(execFile)

describe('Mermaid LaTeX prompt instructions & normalization', () => {
  it('instructs generation and translation prompts to use and preserve $...$ inside Mermaid labels', () => {
    expect(GEMS_SYSTEM_INSTRUCTION).toContain('$...$')
    expect(GEMS_SYSTEM_INSTRUCTION).toContain('\\pi(a|s, \\theta)')
    expect(SECTION_DEEP_SYSTEM_INSTRUCTION).toContain('$...$')
    expect(SECTION_DEEP_SYSTEM_INSTRUCTION).toContain('\\gamma^t')
    expect(TRANSLATION_SYSTEM_INSTRUCTION).toContain('LaTeX expression ($...$ or $$...$$) inside labels')
  })

  it('normalizes REINFORCE Mermaid flowchart math labels with $...$ to Mermaid $$...$$', () => {
    const diagram = [
      'flowchart TD',
      '    A["Inizio Episodio con policy $\\pi(a|s, \\theta)$"] --> B["Generazione completa dell\'episodio fino a $T$"]',
      '    B --> C["Ciclo per ogni step $t = 0, \\dots, T-1$"]',
      '    C --> D["Calcolo del ritorno Monte Carlo $G_t$"]',
      '    D --> E["Calcolo scarto rispetto alla Baseline: $\\delta = G_t - \\hat{v}(S_t, w)$"]',
      '    E --> F["Aggiornamento parametri Baseline $w$ usando $\\delta$"]',
      '    E --> G["Aggiornamento parametri Policy $\\theta$ usando $\\delta$ e $\\gamma^t$"]',
      '    F --> H{"Fine passi dell\'episodio?"}',
      '    G --> H',
      '    H -- "No" --> C',
      '    H -- "Sì" --> A',
      '    style B fill:#fef3c7,stroke:#d97706,stroke-width:2px'
    ].join('\n')

    const normalized = validateMermaidSource(diagram)
    expect(normalized).toContain('$$\\pi(a|s, \\theta)$$')
    expect(normalized).toContain('$$G_t$$')
    expect(normalized).toContain('$$\\delta = G_t - \\hat{v}(S_t, w)$$')
    expect(normalized).toContain('$$\\gamma^t$$')
  })
})

describe('EWMA local document pace adaptation', () => {
  it('stays neutral with fewer than 2 completed blocks in the current document', () => {
    expect(localDocumentPace([]).multiplier).toBe(1)
    expect(localDocumentPace([1.8]).multiplier).toBe(1)
  })

  it('increases bounded multiplier when equal-weight blocks steadily slow down (10s -> 15s -> 20s)', () => {
    const pace = localDocumentPace([1.0, 1.5, 2.0])
    expect(pace.multiplier).toBeGreaterThan(1.15)
    expect(pace.multiplier).toBeLessThanOrEqual(1.65)
    expect(pace.trend).toBeGreaterThan(0)
  })

  it('keeps multiplier at 1.0 when rising times are fully explained by content weight', () => {
    const baseSamples: ParagraphSample[] = [
      { document: 'hist-1', day: '2026-11-28', words: 100, numbers: 0, formulas: 0, seconds: 100 },
      { document: 'hist-2', day: '2026-11-29', words: 100, numbers: 0, formulas: 0, seconds: 100 },
      { document: 'current', day: '2026-12-01', words: 100, numbers: 0, formulas: 0, position: 0.1, seconds: 100 },
      { document: 'current', day: '2026-12-01', words: 150, numbers: 0, formulas: 0, position: 0.3, seconds: 150 },
      { document: 'current', day: '2026-12-01', words: 200, numbers: 0, formulas: 0, position: 0.5, seconds: 200 }
    ]
    const model = paragraphModel(baseSamples, '2026-12-01', 'current')!
    expect(model.localPace.multiplier).toBeCloseTo(1.0, 5)
    expect(model.predict({ words: 100, numbers: 0, formulas: 0 })).toBeCloseTo(100, 3)
  })

  it('adapts upward when current document blocks slow down relative to expected content weight and clamps extreme spikes', () => {
    const samples: ParagraphSample[] = [
      { document: 'hist-1', day: '2026-11-28', words: 100, numbers: 0, formulas: 0, seconds: 60 },
      { document: 'hist-2', day: '2026-11-29', words: 100, numbers: 0, formulas: 0, seconds: 60 },
      { document: 'hist-3', day: '2026-11-30', words: 100, numbers: 0, formulas: 0, seconds: 60 },
      { document: 'current', day: '2026-12-01', words: 100, numbers: 0, formulas: 0, position: 0.1, seconds: 60 },
      { document: 'current', day: '2026-12-01', words: 100, numbers: 0, formulas: 0, position: 0.25, seconds: 90 },
      { document: 'current', day: '2026-12-01', words: 100, numbers: 0, formulas: 0, position: 0.4, seconds: 120 }
    ]
    const withoutDoc = paragraphModel(samples, '2026-12-01')!
    const withDoc = paragraphModel(samples, '2026-12-01', 'current')!
    expect(withoutDoc.localPace.multiplier).toBe(1)
    expect(withDoc.localPace.multiplier).toBeGreaterThan(1.1)
    expect(withDoc.predict({ words: 100, numbers: 0, formulas: 0 })).toBeGreaterThan(
      withoutDoc.predict({ words: 100, numbers: 0, formulas: 0 })
    )

    const extreme = localDocumentPace([1, 10, 20, 30, 40, 50])
    expect(extreme.multiplier).toBeLessThanOrEqual(1.65)
    const veryFast = localDocumentPace([0.1, 0.1, 0.1, 0.1, 0.1, 0.1])
    expect(veryFast.multiplier).toBeGreaterThanOrEqual(0.65)
  })
})

describe('Multi-format audio helpers & import preserving original files', () => {
  let tempRoot: string

  beforeEach(async () => {
    tempRoot = await mkdtemp(path.join(tmpdir(), 'lezionify-multiformat-'))
  })

  afterEach(async () => {
    await rm(tempRoot, { recursive: true, force: true })
  })

  it('classifies known formats, playback MIME types, Gemini direct MIME and strips extensions', () => {
    expect(isKnownAudioExtension('lezione.m4a')).toBe(true)
    expect(isKnownAudioExtension('lezione.flac')).toBe(true)
    expect(isKnownAudioExtension('lezione.wma')).toBe(true)
    expect(isKnownAudioExtension('note.txt')).toBe(false)
    expect(isAudioCandidateFile('clip.m4r')).toBe(true)
    expect(isAudioCandidateFile('documento.pdf')).toBe(false)
    expect(audioMimeTypeForPlayback('a.ogg')).toBe('audio/ogg')
    expect(audioMimeTypeForPlayback('a.flac')).toBe('audio/flac')
    expect(audioMimeTypeForPlayback('a.wma')).toBeNull()
    expect(audioMimeTypeForPlayback('a.aiff')).toBeNull()
    expect(geminiDirectAudioMime('a.flac')).toBe('audio/flac')
    expect(geminiDirectAudioMime('a.wma')).toBeNull()
    expect(stripAudioExtension('Fisica_01.m4a')).toBe('Fisica_01')
    expect(stripAudioExtension('Fisica_01.ogg')).toBe('Fisica_01')
  })

  it('imports WAV, OGG and AIFF keeping originals byte-for-byte intact and caching MP3 derivative only for non-Chromium formats', async () => {
    const ffmpeg = getFfmpegPath()
    const wavPath = path.join(tempRoot, '2026-1201-09-00-00.wav')
    const oggPath = path.join(tempRoot, 'ML 2026-1201-10-00-00.ogg')
    const aiffPath = path.join(tempRoot, '2026-1201-11-00-00.aiff')
    const txtPath = path.join(tempRoot, 'appunti.txt')

    await execFileAsync(ffmpeg, ['-nostdin', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1.2', wavPath])
    await execFileAsync(ffmpeg, ['-nostdin', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1.2', '-c:a', 'libvorbis', oggPath])
    await execFileAsync(ffmpeg, ['-nostdin', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1.2', aiffPath])
    await writeFile(txtPath, 'non e audio', 'utf8')

    const sha256 = async (p: string) => createHash('sha256').update(await readFile(p)).digest('hex')
    const wavHash = await sha256(wavPath)
    const oggHash = await sha256(oggPath)
    const aiffHash = await sha256(aiffPath)

    const archiveDir = path.join(tempRoot, 'archive')
    const archive = new ArchiveService(archiveDir)
    await archive.initialize()

    const selection = await archive.prepareAudioImport([wavPath, oggPath, aiffPath, txtPath])
    expect(selection.files).toHaveLength(3)
    expect(selection.files.map(f => f.name)).toEqual([
      '2026-1201-09-00-00.wav',
      'ML 2026-1201-10-00-00.ogg',
      '2026-1201-11-00-00.aiff'
    ])

    const summary = await archive.importFiles([wavPath, oggPath, aiffPath, txtPath])
    expect(summary.imported).toHaveLength(3)
    expect(summary.skipped).toHaveLength(1)

    const wavLecture = summary.imported.find(l => l.sourceAudioFileName.endsWith('.wav'))!
    const oggLecture = summary.imported.find(l => l.sourceAudioFileName.endsWith('.ogg'))!
    const aiffLecture = summary.imported.find(l => l.sourceAudioFileName.endsWith('.aiff'))!

    expect(wavLecture.audioFileName.endsWith('.wav')).toBe(true)
    expect(oggLecture.audioFileName.endsWith('.ogg')).toBe(true)
    expect(aiffLecture.audioFileName.endsWith('.aiff')).toBe(true)
    expect(wavLecture.durationSeconds).toBeGreaterThan(0.5)
    expect(oggLecture.durationSeconds).toBeGreaterThan(0.5)
    expect(aiffLecture.durationSeconds).toBeGreaterThan(0.5)

    // Verify original files on disk are byte-for-byte identical
    const storedWav = await archive.getAudioFilePath(wavLecture.id)
    const storedOgg = await archive.getAudioFilePath(oggLecture.id)
    const storedAiff = await archive.getAudioFilePath(aiffLecture.id)
    expect(await sha256(storedWav!)).toBe(wavHash)
    expect(await sha256(storedOgg!)).toBe(oggHash)
    expect(await sha256(storedAiff!)).toBe(aiffHash)

    // Native formats stream directly; AIFF produces cached MP3 derivative without modifying original
    expect(await archive.getPlayableAudioFilePath(wavLecture.id)).toBe(storedWav)
    expect(await archive.getPlayableAudioFilePath(oggLecture.id)).toBe(storedOgg)
    const playableAiff = await archive.getPlayableAudioFilePath(aiffLecture.id)
    expect(playableAiff).not.toBe(storedAiff)
    expect(playableAiff?.endsWith('.mp3')).toBe(true)
    expect(await sha256(storedAiff!)).toBe(aiffHash)
  })
})

describe('MobileCompanion processing sync (opt-in, dedup, revocation)', () => {
  let tempRoot: string

  beforeEach(async () => {
    tempRoot = await mkdtemp(path.join(tmpdir(), 'lezionify-mobile-proc-'))
  })

  afterEach(async () => {
    await rm(tempRoot, { recursive: true, force: true })
  })

  const samplePipeline = (overrides: Partial<ArchivePipelineStatus> = {}): ArchivePipelineStatus => ({
    version: 1,
    runId: 'run-1',
    trigger: 'manual',
    status: 'running',
    activeStage: 'notes',
    currentLectureId: 'lec-2',
    currentLectureTitle: 'REINFORCE e Policy Gradient',
    message: 'Generazione dispense in corso',
    startedAt: '2026-12-01T18:00:00.000Z',
    updatedAt: '2026-12-01T18:30:00.000Z',
    completedAt: null,
    stopRequested: false,
    includeTranslation: true,
    queuedImportLectureIds: ['lec-5'],
    tasks: [],
    stageSummaries: {
      transcription: { total: 4, pending: 0, running: 0, succeeded: 4, failed: 0, blocked: 0, skipped: 0 },
      notes: { total: 4, pending: 1, running: 1, succeeded: 2, failed: 0, blocked: 0, skipped: 0 },
      translation: { total: 4, pending: 4, running: 0, succeeded: 0, failed: 0, blocked: 0, skipped: 0 }
    },
    ...overrides
  })

  it('summarizes pipeline stages accurately into MobileProcessing', () => {
    const proc = makeMobileProcessing(samplePipeline())
    expect(proc.status).toBe('running')
    expect(proc.activeStage).toBe('notes')
    expect(proc.totalTasks).toBe(12)
    expect(proc.doneTasks).toBe(6)
    expect(proc.remainingTasks).toBe(6)
    expect(proc.failedTasks).toBe(0)
    expect(proc.queuedImports).toBe(1)
    expect(proc.stages.transcription).toEqual({ total: 4, done: 4, remaining: 0, running: 0, failed: 0, blocked: 0 })
    expect(proc.stages.notes).toEqual({ total: 4, done: 2, remaining: 2, running: 1, failed: 0, blocked: 0 })
    expect(proc.stages.translation).toEqual({ total: 4, done: 0, remaining: 4, running: 0, failed: 0, blocked: 0 })
  })

  it('omits processing until opt-in, skips duplicate uploads on updatedAt-only ticks, and revokes cleanly', async () => {
    const published: MobileStatistics[] = []
    let pipeline = samplePipeline()
    const secrets = {
      available: () => true,
      encrypt: (value: string) => Buffer.from(value, 'utf8'),
      decrypt: (buf: Buffer) => buf.toString('utf8')
    }
    const service = new MobileCompanionService(
      path.join(tempRoot, 'mobile.bin'),
      secrets,
      async (_includeMemo, includeProcessing) => ({
        courses: [{ code: 'ML', archived: false }],
        lectures: [{ courseCode: 'ML', studyStatus: 'da_studiare' }],
        pipelineStatus: includeProcessing ? pipeline : undefined,
        dailyHistory: [{ date: '2026-12-01', totalSeconds: 1800 }]
      }),
      async ({ snapshot }) => { published.push(snapshot) }
    )

    await service.configure({ owner: 'test', repo: 'stats', branch: 'main', token: 'ghp_testtoken123' })
    const initial = await service.publish()
    expect(initial.processingEnabled).toBe(false)
    expect(published).toHaveLength(1)
    expect(published[0].processing).toBeUndefined()

    const enabled = await service.setProcessingEnabled(true)
    expect(enabled.processingEnabled).toBe(true)
    expect(published).toHaveLength(2)
    expect(published[1].processing?.doneTasks).toBe(6)
    expect(published[1].processing?.remainingTasks).toBe(6)

    // Only updatedAt changes -> fingerprint unchanged -> no redundant upload
    pipeline = samplePipeline({ updatedAt: '2026-12-01T18:31:00.000Z' })
    await service.publish()
    expect(published).toHaveLength(2)

    // Real stage progress -> publishes new revision
    pipeline = samplePipeline({
      stageSummaries: {
        transcription: { total: 4, pending: 0, running: 0, succeeded: 4, failed: 0, blocked: 0, skipped: 0 },
        notes: { total: 4, pending: 0, running: 1, succeeded: 3, failed: 0, blocked: 0, skipped: 0 },
        translation: { total: 4, pending: 4, running: 0, succeeded: 0, failed: 0, blocked: 0, skipped: 0 }
      }
    })
    await service.publish()
    expect(published).toHaveLength(3)
    expect(published[2].processing?.doneTasks).toBe(7)

    // Disabling immediately publishes without processing
    const disabled = await service.setProcessingEnabled(false)
    expect(disabled.processingEnabled).toBe(false)
    expect(published).toHaveLength(4)
    expect(published[3].processing).toBeUndefined()
  })
})
