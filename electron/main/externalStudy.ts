import { validateStudySession } from './archiveValidation'
import { randomUUID } from 'node:crypto'
import { mkdir, rename } from 'node:fs/promises'
import { dirname } from 'node:path'
import { performance } from 'node:perf_hooks'
import { atomicWrite, readRecoverable } from './atomicFile'
import { AsyncMutex } from './asyncMutex'
import { splitStudyInterval } from '../../shared/studyHistory'
import type { StudySession } from '../../shared/archive'
import type {
  ExternalStudyCommand,
  ExternalStudyPauseReason,
  ExternalStudyState
} from '../../shared/externalStudy'

export const EXTERNAL_STUDY_MAX_SUSPEND_SECONDS = 6 * 3600
const SUSPEND_NOTICE_MIN_SECONDS = 15

interface PendingSuspend {
  addedSeconds: number
  capped: boolean
  parts: number[]
}

interface Saved {
  version: 1
  id: string
  courseCode: string
  status: ExternalStudyState['status']
  segments: StudySession[]
  part: number
  removedIds?: string[]
  pendingSuspend?: PendingSuspend
}

const emptySaved = (): Saved => ({
  version: 1,
  id: '',
  courseCode: '',
  status: 'idle',
  segments: [],
  part: 0
})

/** One main-process clock. Checkpoints replay by ID and recover paused, never counting app downtime. */
export class ExternalStudyTimer {
  private saved: Saved = emptySaved()
  private loaded = false
  private recovered = false
  private pauseReason: ExternalStudyPauseReason | undefined
  private error: string | undefined
  private lastMono = 0
  private lastWall = 0
  private lastPersistMono = 0
  private remainderMs = 0
  private dirty = false
  private ticking = false
  private suspendedReasons = new Set<'suspended' | 'locked'>()
  private activeSuspendPart: number | null = null
  private mutex = new AsyncMutex()
  private readonly monoNow: () => number

  constructor(
    private file: string,
    private saveSessions: (
      sessions: StudySession[],
      removed?: string[]
    ) => Promise<void>,
    private now = Date.now,
    private zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
    monoNow?: () => number
  ) {
    this.monoNow =
      monoNow ?? (now === Date.now ? () => performance.now() : () => now())
  }

  private async quarantineCorruptFile() {
    const suffix = `.corrupt-${this.now()}`
    await rename(this.file, `${this.file}${suffix}`).catch(() => {})
    await rename(`${this.file}.bak`, `${this.file}.bak${suffix}`).catch(
      () => {}
    )
  }

  private async load() {
    if (this.loaded) return
    let parsed: Saved | null = null
    try {
      const raw = await readRecoverable(this.file)
      const value = JSON.parse(raw) as Saved
      if (
        !value ||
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
      ) {
        throw new Error('Timer salvato non valido.')
      }
      value.segments.forEach(validateStudySession)
      parsed = value
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        await this.quarantineCorruptFile()
        this.saved = emptySaved()
        this.recovered = false
        this.pauseReason = undefined
        this.remainderMs = 0
        this.error = 'Checkpoint timer corrotto: ripristinato a zero.'
        this.loaded = true
        this.lastMono = this.monoNow()
        this.lastWall = this.now()
        return
      }
    }

    if (parsed) {
      this.saved = parsed
      if (parsed.status === 'running') {
        parsed.status = 'paused'
        parsed.part++
        this.recovered = true
        this.pauseReason = 'recovered'
      }
      await this.syncSessions()
      // Clean up legacy idle checkpoints that still held finished segments or completed deletions.
      if (
        this.saved.status === 'idle' &&
        (this.saved.segments.length > 0 ||
          this.saved.courseCode ||
          this.saved.id ||
          this.saved.removedIds?.length)
      ) {
        this.saved = emptySaved()
        await mkdir(dirname(this.file), { recursive: true })
        await atomicWrite(this.file, JSON.stringify(this.saved))
      }
    }

    this.loaded = true
    this.lastMono = this.monoNow()
    this.lastWall = this.now()
  }

  private snapshot(): ExternalStudyState {
    const active = this.saved.status !== 'idle'
    const pending = this.saved.pendingSuspend
    const showNotice =
      active &&
      pending &&
      (pending.capped || pending.addedSeconds >= SUSPEND_NOTICE_MIN_SECONDS)
    return {
      status: this.saved.status,
      courseCode: active ? this.saved.courseCode || null : null,
      seconds: active
        ? this.saved.segments.reduce((sum, s) => sum + s.durationSeconds, 0)
        : 0,
      recovered: active ? this.recovered : false,
      ...(active && this.pauseReason ? { pauseReason: this.pauseReason } : {}),
      ...(showNotice
        ? {
            suspendNotice: {
              addedSeconds: pending.addedSeconds,
              capped: pending.capped
            }
          }
        : {}),
      error: this.error
    }
  }

  private creditInterval(
    wallStart: number,
    wallEnd: number,
    seconds: number,
    part: number
  ) {
    for (const piece of splitStudyInterval(
      wallStart,
      wallEnd,
      seconds,
      this.zone
    )) {
      if (piece.seconds <= 0) continue
      const id = `external-study:${this.saved.id}:${part}:${piece.date}`
      const existing = this.saved.segments.find((s) => s.id === id)
      if (existing) {
        existing.durationSeconds += piece.seconds
        existing.endTime = new Date(piece.end).toISOString()
      } else {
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
      this.dirty = true
    }
  }

  private creditSuspendSeconds(seconds: number, wallEnd: number) {
    if (seconds <= 0) return
    const prev = this.saved.pendingSuspend
    const alreadyAdded = prev?.addedSeconds ?? 0
    const remainingCap = Math.max(
      0,
      EXTERNAL_STUDY_MAX_SUSPEND_SECONDS - alreadyAdded
    )
    const credited = Math.min(seconds, remainingCap)
    const capped =
      (prev?.capped ?? false) || seconds > remainingCap || remainingCap === 0

    if (this.activeSuspendPart === null) {
      this.saved.part++
      this.activeSuspendPart = this.saved.part
    }
    const suspendPart = this.activeSuspendPart

    if (credited > 0) {
      const wallStart = wallEnd - credited * 1000
      this.creditInterval(wallStart, wallEnd, credited, suspendPart)
    }

    const parts = prev?.parts ? [...prev.parts] : []
    if (!parts.includes(suspendPart)) parts.push(suspendPart)
    this.saved.pendingSuspend = {
      addedSeconds: alreadyAdded + credited,
      capped,
      parts
    }
    this.dirty = true

    if (capped) {
      this.saved.status = 'paused'
      this.saved.part++
      this.activeSuspendPart = null
      this.pauseReason = 'suspend-cap'
      this.remainderMs = 0
    }
  }

  private advance() {
    const mono = this.monoNow()
    const wall = this.now()
    const monoDelta = mono - this.lastMono
    const wallDelta = wall - this.lastWall
    if (this.saved.status !== 'running') {
      this.lastMono = mono
      this.lastWall = wall
      return
    }

    const isGap = monoDelta < 0 || monoDelta > 15000 || wallDelta > 15000
    if (this.suspendedReasons.size > 0 || isGap) {
      const elapsedMs = Math.max(
        monoDelta > 0 ? monoDelta : 0,
        wallDelta > 0 ? wallDelta : 0
      )
      const totalMs = this.remainderMs + elapsedMs
      const seconds = Math.floor(totalMs / 1000)
      this.lastMono = mono
      this.lastWall = wall
      if (!seconds) {
        this.remainderMs = totalMs
        return
      }
      this.remainderMs = totalMs - seconds * 1000
      this.creditSuspendSeconds(seconds, wall)
      if (this.suspendedReasons.size === 0 && this.activeSuspendPart !== null) {
        // Isolate the gap in its own part so subsequent awake time stays separate.
        this.saved.part++
        this.activeSuspendPart = null
      }
      return
    }

    const totalMs = this.remainderMs + monoDelta
    const seconds = Math.floor(totalMs / 1000)
    this.lastMono = mono
    this.lastWall = wall
    if (!seconds) {
      this.remainderMs = totalMs
      return
    }
    this.remainderMs = totalMs - seconds * 1000
    const wallStart = wall - seconds * 1000
    this.creditInterval(wallStart, wall, seconds, this.saved.part)
  }

  noteSystemState(
    reason: 'suspended' | 'locked',
    active: boolean
  ): Promise<ExternalStudyState> {
    return this.mutex.runExclusive(async () => {
      await this.load()
      if (active) {
        if (this.saved.status === 'running') {
          // Flush awake time up to the suspend/lock boundary before marking suspended.
          this.advance()
        }
        this.suspendedReasons.add(reason)
        if (this.saved.status === 'running') {
          await this.persist()
        }
        return this.snapshot()
      }

      if (this.saved.status === 'running') {
        this.advance()
      }
      this.suspendedReasons.delete(reason)
      if (this.suspendedReasons.size === 0) {
        if (this.activeSuspendPart !== null) {
          this.saved.part++
          this.activeSuspendPart = null
        }
        if (
          this.saved.pendingSuspend &&
          !this.saved.pendingSuspend.capped &&
          this.saved.pendingSuspend.addedSeconds < SUSPEND_NOTICE_MIN_SECONDS
        ) {
          this.saved.pendingSuspend = undefined
        }
        if (this.dirty) {
          await this.persist()
        }
      }
      return this.snapshot()
    })
  }

  private syncSessions(
    segments = this.saved.segments,
    removedIds = this.saved.removedIds
  ) {
    // Keep deleted IDs in the checkpoint until the next run: replay removes them
    // idempotently if the history write was interrupted after the checkpoint.
    return this.saveSessions(segments, removedIds)
  }

  private async persist() {
    const payload = JSON.stringify(this.saved)
    const segmentsCopy = structuredClone(this.saved.segments)
    const removedCopy = this.saved.removedIds
      ? [...this.saved.removedIds]
      : undefined
    await mkdir(dirname(this.file), { recursive: true })
    try {
      await atomicWrite(this.file, payload)
      await this.syncSessions(segmentsCopy, removedCopy)
      this.error = undefined
      this.dirty = false
    } catch (error) {
      this.error = 'Tempo non ancora salvato. Riprova prima di chiudere l’app.'
      throw error
    }
    this.lastPersistMono = this.monoNow()
  }

  async state(): Promise<ExternalStudyState> {
    if (!this.loaded) {
      await this.mutex.runExclusive(() => this.load())
    }
    this.advance()
    return this.snapshot()
  }

  tick(): Promise<ExternalStudyState> {
    if (this.ticking) {
      this.advance()
      return Promise.resolve(this.snapshot())
    }
    this.ticking = true
    return this.mutex
      .runExclusive(async () => {
        await this.load()
        const wasRunning = this.saved.status === 'running'
        this.advance()
        if (
          (wasRunning || this.dirty) &&
          (this.monoNow() - this.lastPersistMono >= 5000 ||
            this.saved.status !== 'running')
        ) {
          await this.persist()
        }
        return this.snapshot()
      })
      .finally(() => {
        this.ticking = false
      })
  }

  command(command: ExternalStudyCommand): Promise<ExternalStudyState> {
    return this.mutex.runExclusive(async () => {
      await this.load()
      if (
        !command ||
        ![
          'start',
          'pause',
          'resume',
          'stop',
          'discard',
          'confirm-suspend',
          'discard-suspend'
        ].includes(command.type)
      ) {
        throw new Error('Comando timer non valido.')
      }

      if (command.type === 'confirm-suspend') {
        this.advance()
        if (!this.saved.pendingSuspend) return this.snapshot()
        this.saved.pendingSuspend = undefined
        if (this.pauseReason === 'suspend-cap') this.pauseReason = undefined
        this.dirty = true
        await this.persist()
        return this.snapshot()
      }

      if (command.type === 'discard-suspend') {
        this.advance()
        const pending = this.saved.pendingSuspend
        if (!pending) return this.snapshot()
        const prefixes = pending.parts.map(
          (part) => `external-study:${this.saved.id}:${part}:`
        )
        const removed = this.saved.segments
          .filter((segment) =>
            prefixes.some((prefix) => segment.id.startsWith(prefix))
          )
          .map((segment) => segment.id)
        if (removed.length > 0) {
          this.saved.removedIds = Array.from(
            new Set([...(this.saved.removedIds ?? []), ...removed])
          )
          this.saved.segments = this.saved.segments.filter(
            (segment) => !removed.includes(segment.id)
          )
        }
        this.saved.pendingSuspend = undefined
        this.activeSuspendPart = null
        if (this.pauseReason === 'suspend-cap') this.pauseReason = undefined
        this.dirty = true
        await this.persist()
        return this.snapshot()
      }

      if (command.type === 'pause') {
        if (this.saved.status !== 'running') return this.snapshot()
        this.advance()
        this.saved.status = 'paused'
        this.saved.part++
        this.activeSuspendPart = null
        if (command.reason === 'system') this.pauseReason = 'system'
        else if (!this.pauseReason) this.pauseReason = undefined
        this.lastMono = this.monoNow()
        this.lastWall = this.now()
        await this.persist()
        return this.snapshot()
      }

      if (command.type === 'resume') {
        if (this.saved.status !== 'paused') return this.snapshot()
        this.saved.status = 'running'
        this.recovered = false
        this.pauseReason = undefined
        this.lastMono = this.monoNow()
        this.lastWall = this.now()
        await this.persist()
        return this.snapshot()
      }

      if (command.type === 'start') {
        this.advance()
        if (this.saved.status !== 'idle') {
          throw new Error('Termina prima il timer corrente.')
        }
        if (
          typeof command.courseCode !== 'string' ||
          !command.courseCode.trim() ||
          command.courseCode.length > 120
        ) {
          throw new Error('Seleziona un corso.')
        }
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
        this.pauseReason = undefined
        this.activeSuspendPart = null
        this.remainderMs = 0
        this.lastMono = this.monoNow()
        this.lastWall = this.now()
        await this.persist()
        return this.snapshot()
      }

      if (command.type === 'stop') {
        if (
          this.saved.status === 'idle' &&
          !this.saved.segments.length &&
          !this.saved.id
        ) {
          this.error = undefined
          return this.snapshot()
        }
        this.advance()
        this.saved.status = 'paused'
        this.saved.part++
        this.saved.pendingSuspend = undefined
        this.activeSuspendPart = null
        this.lastMono = this.monoNow()
        this.lastWall = this.now()
        // Persist while still keeping segments & id intact: if disk fails,
        // user can retry stop or choose discard to delete this unsaved run.
        await this.persist()
        this.saved = emptySaved()
        this.recovered = false
        this.pauseReason = undefined
        this.remainderMs = 0
        await mkdir(dirname(this.file), { recursive: true })
        await atomicWrite(this.file, JSON.stringify(this.saved))
        return this.snapshot()
      }

      // command.type === 'discard'
      if (!this.saved.id) {
        this.error = undefined
        return this.snapshot()
      }
      this.advance()
      this.saved.status = 'idle'
      this.saved.removedIds = Array.from(
        new Set([
          ...(this.saved.removedIds ?? []),
          ...this.saved.segments.map((segment) => segment.id)
        ])
      )
      // Empty segments also prevent older builds from replaying deleted time.
      this.saved.segments = []
      this.saved.courseCode = ''
      this.saved.pendingSuspend = undefined
      this.activeSuspendPart = null
      this.recovered = false
      this.pauseReason = undefined
      this.remainderMs = 0
      this.saved.part++
      this.lastMono = this.monoNow()
      this.lastWall = this.now()
      await this.persist()
      this.saved = emptySaved()
      await mkdir(dirname(this.file), { recursive: true })
      await atomicWrite(this.file, JSON.stringify(this.saved))
      return this.snapshot()
    })
  }
}
