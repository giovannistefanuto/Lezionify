import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ExternalStudyTimer } from '../../electron/main/externalStudy'
import type { StudySession } from '../../shared/archive'

const dirs: string[] = []

afterEach(async () => {
  while (dirs.length) {
    await rm(dirs.pop()!, { recursive: true, force: true })
  }
})

async function createFixture(startIso = '2026-12-10T10:00:00.000Z') {
  const dir = await mkdtemp(join(tmpdir(), 'lezionify-ext-study-'))
  dirs.push(dir)
  const file = join(dir, 'external-study.json')
  const saved = new Map<string, StudySession>()
  let wallNow = Date.parse(startIso)
  let monoNow = 100_000
  let failWrites = false
  let writeDelayMs = 0
  let writeCount = 0

  const saveSessions = async (
    sessions: StudySession[],
    removed: string[] = []
  ) => {
    writeCount++
    if (writeDelayMs > 0) {
      await new Promise((r) => setTimeout(r, writeDelayMs))
    }
    if (failWrites) throw new Error('Simulated disk error')
    for (const id of removed) saved.delete(id)
    for (const s of sessions) saved.set(s.id, structuredClone(s))
  }

  const make = () =>
    new ExternalStudyTimer(
      file,
      saveSessions,
      () => wallNow,
      'Europe/Rome',
      () => monoNow
    )

  return {
    dir,
    file,
    saved,
    make,
    advance: (ms: number) => {
      wallNow += ms
      monoNow += ms
    },
    shiftWallClock: (ms: number) => {
      wallNow += ms
    },
    advanceMonoOnly: (ms: number) => {
      monoNow += ms
    },
    setFailWrites: (v: boolean) => {
      failWrites = v
    },
    setWriteDelayMs: (ms: number) => {
      writeDelayMs = ms
    },
    getWriteCount: () => writeCount
  }
}

describe('ExternalStudyTimer — affidabilità, clock monotonico e ciclo di vita', () => {
  it('azzera secondi, corso e recovered dopo stop, anche dopo riavvio, preservando lo storico', async () => {
    const f = await createFixture()
    const timer = f.make()

    await timer.command({ type: 'start', courseCode: 'ALGO' })
    for (let i = 0; i < 12; i++) {
      f.advance(1000)
      await timer.tick()
    }
    const stopped = await timer.command({ type: 'stop' })
    expect(stopped).toMatchObject({
      status: 'idle',
      seconds: 0,
      courseCode: null,
      recovered: false
    })
    expect(
      [...f.saved.values()].reduce((sum, s) => sum + s.durationSeconds, 0)
    ).toBe(12)

    const restarted = f.make()
    expect(await restarted.state()).toMatchObject({
      status: 'idle',
      seconds: 0,
      courseCode: null,
      recovered: false
    })
  })

  it('pulisce checkpoint legacy rimasti in idle con segmenti residui all’avvio', async () => {
    const f = await createFixture()
    await writeFile(
      f.file,
      JSON.stringify({
        version: 1,
        id: 'legacy-run',
        courseCode: 'ALGO',
        status: 'idle',
        part: 1,
        segments: [
          {
            id: 'external-study:legacy-run:0:2026-12-10',
            lectureId: null,
            courseCode: 'ALGO',
            startTime: '2026-12-10T09:00:00.000Z',
            endTime: '2026-12-10T09:05:00.000Z',
            durationSeconds: 300,
            date: '2026-12-10',
            mode: 'manual',
            provenance: 'manual',
            timingQuality: 'declared'
          }
        ]
      })
    )

    const timer = f.make()
    expect(await timer.state()).toMatchObject({
      status: 'idle',
      seconds: 0,
      courseCode: null,
      recovered: false
    })
    // I 300 secondi legacy vengono sincronizzati nello storico prima della pulizia
    expect(
      [...f.saved.values()].reduce((sum, s) => sum + s.durationSeconds, 0)
    ).toBe(300)
  })

  it('azzera recovered e pauseReason dopo stop su sessione recuperata in pausa', async () => {
    const f = await createFixture()
    const t1 = f.make()
    await t1.command({ type: 'start', courseCode: 'ALGO' })
    f.advance(5000)
    await t1.tick()

    f.advance(60_000)
    const t2 = f.make()
    expect(await t2.state()).toMatchObject({
      status: 'paused',
      seconds: 5,
      recovered: true,
      pauseReason: 'recovered'
    })

    const stopped = await t2.command({ type: 'stop' })
    expect(stopped).toMatchObject({
      status: 'idle',
      seconds: 0,
      courseCode: null,
      recovered: false
    })
    expect(stopped.pauseReason).toBeUndefined()
  })

  it('discard dopo uno stop già salvato è un no-op e non elimina sessioni salvate', async () => {
    const f = await createFixture()
    const timer = f.make()
    await timer.command({ type: 'start', courseCode: 'ALGO' })
    for (let i = 0; i < 10; i++) {
      f.advance(1000)
      await timer.tick()
    }
    await timer.command({ type: 'stop' })
    expect(
      [...f.saved.values()].reduce((sum, s) => sum + s.durationSeconds, 0)
    ).toBe(10)

    const afterDiscard = await timer.command({ type: 'discard' })
    expect(afterDiscard).toMatchObject({ status: 'idle', seconds: 0 })
    expect(
      [...f.saved.values()].reduce((sum, s) => sum + s.durationSeconds, 0)
    ).toBe(10)
  })

  it('ignora piccoli salti all’indietro dell’orologio di sistema (NTP) usando il clock monotonico', async () => {
    const f = await createFixture()
    const timer = f.make()
    await timer.command({ type: 'start', courseCode: 'ALGO' })
    f.advance(2000)
    await timer.tick()

    // Orologio di sistema (wall-clock) arretra di 3 secondi mentre il clock monotonico avanza normalmente
    f.shiftWallClock(-3000)
    f.advanceMonoOnly(1000)
    const state = await timer.tick()
    expect(state.status).toBe('running')
    expect(state.seconds).toBe(3)
  })

  it('continua a contare durante sospensione/blocco PC (anche con clock monotonico fermo) e permette conferma o scarto al risveglio', async () => {
    const f = await createFixture()
    const timer = f.make()
    await timer.command({ type: 'start', courseCode: 'ALGO' })
    f.advance(10_000)
    await timer.tick()

    // Sospensione PC per 25 minuti: su Windows performance.now() può restare fermo mentre Date.now() avanza
    await timer.noteSystemState('suspended', true)
    f.shiftWallClock(25 * 60 * 1000)
    const resumed = await timer.noteSystemState('suspended', false)

    expect(resumed.status).toBe('running')
    expect(resumed.seconds).toBe(10 + 25 * 60)
    expect(resumed.suspendNotice).toEqual({
      addedSeconds: 25 * 60,
      capped: false
    })

    // Ulteriore studio da sveglio (10s)
    f.advance(10_000)
    await timer.tick()
    // Scarta solo il tempo in sospensione: devono restare i 10s prima + 10s dopo = 20s
    const afterDiscard = await timer.command({ type: 'discard-suspend' })
    expect(afterDiscard.status).toBe('running')
    expect(afterDiscard.seconds).toBe(20)
    expect(afterDiscard.suspendNotice).toBeUndefined()
    expect(
      [...f.saved.values()].reduce((sum, s) => sum + s.durationSeconds, 0)
    ).toBe(20)
  })

  it('applica il limite di sicurezza di 6 ore in sospensione e mette in pausa chiedendo conferma', async () => {
    const f = await createFixture()
    const timer = f.make()
    await timer.command({ type: 'start', courseCode: 'ALGO' })
    f.advance(5000)
    await timer.tick()

    // Sospensione di 8 ore (> limite 6 ore)
    await timer.noteSystemState('suspended', true)
    f.shiftWallClock(8 * 3600 * 1000)
    const woken = await timer.noteSystemState('suspended', false)

    expect(woken.status).toBe('paused')
    expect(woken.pauseReason).toBe('suspend-cap')
    expect(woken.seconds).toBe(5 + 6 * 3600)
    expect(woken.suspendNotice).toEqual({
      addedSeconds: 6 * 3600,
      capped: true
    })

    const confirmed = await timer.command({ type: 'confirm-suspend' })
    expect(confirmed.seconds).toBe(5 + 6 * 3600)
    expect(confirmed.suspendNotice).toBeUndefined()
    expect(confirmed.pauseReason).toBeUndefined()
  })

  it('espone pauseReason="system" quando viene comandata una pausa di sistema esplicita', async () => {
    const f = await createFixture()
    const timer = f.make()
    await timer.command({ type: 'start', courseCode: 'ALGO' })
    f.advance(3000)
    await timer.tick()

    await timer.command({ type: 'pause', reason: 'system' })
    expect(await timer.state()).toMatchObject({
      status: 'paused',
      seconds: 3,
      pauseReason: 'system'
    })

    await timer.command({ type: 'resume' })
    expect((await timer.state()).pauseReason).toBeUndefined()
  })

  it('state() avanza il clock in memoria tra un tick e l’altro e conserva i sub-secondi tra pause e riprese', async () => {
    const f = await createFixture()
    const timer = f.make()
    await timer.command({ type: 'start', courseCode: 'ALGO' })

    // Prima ancora di chiamare tick(), state() riflette il tempo trascorso
    f.advance(3500)
    expect((await timer.state()).seconds).toBe(3)

    // 5 blocchi da 600ms con pausa/riprendi -> 3s + 3.5s = 6.5s -> 6 secondi contati senza troncamenti
    for (let i = 0; i < 5; i++) {
      f.advance(600)
      await timer.command({ type: 'pause' })
      await timer.command({ type: 'resume' })
    }
    expect((await timer.state()).seconds).toBe(6)
  })

  it('pause in stato idle o già in pausa è un no-op senza scritture su disco né errori fantasma', async () => {
    const f = await createFixture()
    const timer = f.make()
    await timer.command({ type: 'start', courseCode: 'ALGO' })
    f.advance(5000)
    await timer.tick()
    await timer.command({ type: 'stop' })

    const writesBefore = f.getWriteCount()
    f.setFailWrites(true)
    const afterIdlePause = await timer.command({
      type: 'pause',
      reason: 'system'
    })
    expect(afterIdlePause).toMatchObject({ status: 'idle', seconds: 0 })
    expect(afterIdlePause.error).toBeUndefined()
    expect(f.getWriteCount()).toBe(writesBefore)
  })

  it('mette in quarantena external-study.json corrotto e ripristina il timer usabile', async () => {
    const f = await createFixture()
    await writeFile(f.file, '{corrupted json', 'utf-8')

    const timer = f.make()
    const state = await timer.state()
    expect(state).toMatchObject({ status: 'idle', seconds: 0, courseCode: null })
    expect(state.error).toContain('corrotto')

    const files = await readdir(f.dir)
    expect(files.some((name) => name.includes('.corrupt-'))).toBe(true)

    // Può avviare subito una nuova sessione normalmente
    const started = await timer.command({ type: 'start', courseCode: 'ALGO' })
    expect(started).toMatchObject({
      status: 'running',
      courseCode: 'ALGO',
      seconds: 0
    })
    expect(started.error).toBeUndefined()
  })

  it('non crea segmenti da 0 secondi allo scavalcamento della mezzanotte', async () => {
    // 22:59:59.800Z = 23:59:59.800 Europe/Rome
    const f = await createFixture('2026-12-10T22:59:59.800Z')
    const timer = f.make()
    await timer.command({ type: 'start', courseCode: 'ALGO' })
    f.advance(1000)
    await timer.tick()
    f.advance(5000)
    await timer.tick()

    const segments = [...f.saved.values()]
    expect(segments.every((s) => s.durationSeconds > 0)).toBe(true)
    expect(segments.reduce((sum, s) => sum + s.durationSeconds, 0)).toBe(6)
  })

  it('non blocca state() né accoda tick multipli durante un persist lento', async () => {
    const f = await createFixture()
    const timer = f.make()
    await timer.command({ type: 'start', courseCode: 'ALGO' })

    f.setWriteDelayMs(250)
    f.advance(5000)

    const tick1 = timer.tick()
    const t0 = Date.now()
    // Secondo tick sovrapposto e lettura state() devono rispondere subito senza accodarsi al persist da 250ms
    const [tick2State, liveState] = await Promise.all([
      timer.tick(),
      timer.state()
    ])
    const nonBlockingMs = Date.now() - t0
    expect(nonBlockingMs).toBeLessThan(150)
    expect(liveState.seconds).toBe(5)
    expect(tick2State.seconds).toBe(5)

    await tick1
  })
})
