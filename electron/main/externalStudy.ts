import { validateStudySession } from './archiveValidation'
import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { atomicWrite, readRecoverable } from './atomicFile'
import { AsyncMutex } from './asyncMutex'
import { splitStudyInterval } from '../../shared/studyHistory'
import type { StudySession } from '../../shared/archive'
import type {
  ExternalStudyCommand,
  ExternalStudyState
} from '../../shared/externalStudy'

interface Saved {
  version: 1
  id: string
  courseCode: string
  status: ExternalStudyState['status']
  segments: StudySession[]
  part: number
  removedIds?: string[]
}
/** One main-process clock. Checkpoints replay by ID and recover paused, never counting app downtime. */
export class ExternalStudyTimer {
  private saved: Saved = {
    version: 1,
    id: '',
    courseCode: '',
    status: 'idle',
    segments: [],
    part: 0
  }
  private loaded = false
  private recovered = false
  private error: string | undefined
  private last = 0
  private lastPersist = 0
  private mutex = new AsyncMutex()
  constructor(
    private file: string,
    private saveSessions: (
      sessions: StudySession[],
      removed?: string[]
    ) => Promise<void>,
    private now = Date.now,
    private zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  ) {}
  private async load() {
    if (this.loaded) return
    try {
      const value = JSON.parse(await readRecoverable(this.file)) as Saved
      if (
        value.version !== 1 ||
        !['idle', 'running', 'paused'].includes(value.status) ||
        !Array.isArray(value.segments) ||
        typeof value.courseCode !== 'string' ||
        value.courseCode.length > 120 ||
        typeof value.id !== 'string' ||
        !Number.isSafeInteger(value.part) ||
        value.part < 0 ||
        value.segments.length > 10000 ||
        (value.removedIds !== undefined &&
          (!Array.isArray(value.removedIds) ||
            value.removedIds.length > 10000 ||
            value.removedIds.some(
              (id) =>
                typeof id !== 'string' ||
                !id.startsWith(`external-study:${value.id}:`)
            )))
      )
        throw new Error('Timer salvato non valido.')
      value.segments.forEach(validateStudySession)
      this.saved = value
      if (value.status === 'running') {
        value.status = 'paused'
        value.part++
        this.recovered = true
      }
      await this.syncSessions()
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    this.loaded = true
    this.last = this.now()
  }
  private snapshot(): ExternalStudyState {
    return {
      status: this.saved.status,
      courseCode: this.saved.courseCode || null,
      seconds: this.saved.segments.reduce(
        (sum, s) => sum + s.durationSeconds,
        0
      ),
      recovered: this.recovered,
      error: this.error
    }
  }
  private advance() {
    const now = this.now(),
      delta = now - this.last
    if (this.saved.status !== 'running') {
      this.last = now
      return
    }
    // Missing heartbeat or sleep: retain only the last checkpoint and require explicit resume.
    if (delta < 0 || delta > 15000) {
      this.saved.status = 'paused'
      this.saved.part++
      this.last = now
      return
    }
    const seconds = Math.floor(delta / 1000)
    if (!seconds) return
    const end = this.last + seconds * 1000
    for (const piece of splitStudyInterval(
      this.last,
      end,
      seconds,
      this.zone
    )) {
      const id = `external-study:${this.saved.id}:${this.saved.part}:${piece.date}`
      const existing = this.saved.segments.find((s) => s.id === id)
      if (existing) {
        existing.durationSeconds += piece.seconds
        existing.endTime = new Date(piece.end).toISOString()
      } else
        this.saved.segments.push({
          id,
          lectureId: null,
          courseCode: this.saved.courseCode,
          startTime: new Date(piece.start).toISOString(),
          endTime: new Date(piece.end).toISOString(),
          durationSeconds: piece.seconds,
          date: piece.date,
          mode: 'manual',
          provenance: 'manual',
          timingQuality: 'declared'
        })
    }
    this.last = end
  }
  private syncSessions() {
    // Keep deleted IDs in the checkpoint until the next run: replay removes them
    // idempotently if the history write was interrupted after the checkpoint.
    return this.saveSessions(this.saved.segments, this.saved.removedIds)
  }
  private async persist() {
    await mkdir(dirname(this.file), { recursive: true })
    try {
      await atomicWrite(this.file, JSON.stringify(this.saved))
      await this.syncSessions()
      this.error = undefined
    } catch (error) {
      this.error = 'Tempo non ancora salvato. Riprova prima di chiudere l’app.'
      throw error
    }
    this.lastPersist = this.now()
  }
  state() {
    return this.mutex.runExclusive(async () => {
      await this.load()
      return this.snapshot()
    })
  }
  tick() {
    return this.mutex.runExclusive(async () => {
      await this.load()
      const wasRunning = this.saved.status === 'running'
      this.advance()
      if (
        wasRunning &&
        (this.now() - this.lastPersist >= 5000 ||
          this.saved.status !== 'running')
      )
        await this.persist()
      return this.snapshot()
    })
  }
  command(command: ExternalStudyCommand) {
    return this.mutex.runExclusive(async () => {
      await this.load()
      if (
        !command ||
        !['start', 'pause', 'resume', 'stop', 'discard'].includes(command.type)
      )
        throw new Error('Comando timer non valido.')
      this.advance()
      if (command.type === 'start') {
        if (this.saved.status !== 'idle')
          throw new Error('Termina prima il timer corrente.')
        if (
          typeof command.courseCode !== 'string' ||
          !command.courseCode.trim() ||
          command.courseCode.length > 120
        )
          throw new Error('Seleziona un corso.')
        // Commit the previous stopped run before replacing its recovery checkpoint.
        await this.syncSessions()
        this.saved = {
          version: 1,
          id: randomUUID(),
          courseCode: command.courseCode.trim(),
          status: 'running',
          segments: [],
          part: 0
        }
        this.recovered = false
      } else if (command.type === 'pause' && this.saved.status === 'running') {
        this.saved.status = 'paused'
        this.saved.part++
      } else if (command.type === 'resume' && this.saved.status === 'paused') {
        this.saved.status = 'running'
        this.recovered = false
      } else if (command.type === 'stop') {
        this.saved.status = 'idle'
        this.saved.part++
      } else if (command.type === 'discard' && this.saved.id) {
        this.saved.status = 'idle'
        this.saved.removedIds ??= this.saved.segments.map(
          (segment) => segment.id
        )
        // Empty segments also prevent older builds from replaying deleted time.
        this.saved.segments = []
        this.saved.courseCode = ''
        this.recovered = false
        this.saved.part++
      }
      this.last = this.now()
      await this.persist()
      return this.snapshot()
    })
  }
}
