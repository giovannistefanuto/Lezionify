import { afterEach, describe, expect, it } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ExternalStudyTimer } from '../../electron/main/externalStudy'
import { sessionStudyDays } from '../../shared/sessionStudyDays'
import {
  brokenFormulas,
  repairMathDocument
} from '../../electron/main/ai/mathRepair'
import { courseThreadTitle } from '../../shared/courseRag'
import type { StudySession } from '../../shared/archive'

const directories: string[] = []
afterEach(async () => {
  for (const directory of directories.splice(0))
    await rm(directory, { recursive: true, force: true })
})

describe('giorni utili prima degli esami', () => {
  it('esclude intervalli inclusivi senza doppio conteggio, include oggi e non il giorno di esame', () => {
    const blocks = [
      {
        id: 'a',
        start: '2026-12-05',
        end: '2026-12-07',
        blocking: false,
        excludeStudy: true
      },
      {
        id: 'b',
        start: '2026-12-07',
        end: '2026-12-08',
        blocking: false,
        excludeStudy: true
      },
      {
        id: 'c',
        start: '2026-12-10',
        end: '2026-12-12',
        blocking: false,
        excludeStudy: true
      },
      { id: 'old', start: '2026-12-09', end: '2026-12-09', blocking: true }
    ]
    expect(sessionStudyDays('2026-12-06', '2026-12-10', blocks)).toBe(1)
    expect(sessionStudyDays('2026-12-06', '2026-12-06', blocks)).toBe(0)
    expect(sessionStudyDays('2026-12-06', '2026-12-05', blocks)).toBe(0)
    expect(sessionStudyDays('2026-12-06', '2026-12-10', [])).toBe(4)
  })
  it('usa date locali anche nel passaggio all’ora legale', () => {
    expect(sessionStudyDays('2027-03-27', '2027-03-30', [])).toBe(3)
  })
})

it('ricostruisce anche i titoli storici generici e conserva quelli scelti', () => {
  const messages = [
    {
      id: 'm',
      role: 'user' as const,
      text: '  Prima domanda\n sul corso ',
      createdAt: ''
    }
  ]
  expect(courseThreadTitle({ title: 'Nuova ricerca', messages })).toBe(
    'Prima domanda sul corso'
  )
  expect(courseThreadTitle({ title: 'Mio titolo', messages })).toBe(
    'Mio titolo'
  )
})

describe('riparazione delle sole formule KaTeX errate', () => {
  const source =
    '# Titolo\n\nPrima $A &lt; 0$ dopo. Corretta $x^2$.\n\n```python\n$B &gt; 0$\n```\n\n`$C &lt; 0$`'
  it('rileva l’errore riportato senza toccare codice, testo e formule valide', async () => {
    expect(brokenFormulas(source).map((f) => f.latex)).toEqual(['A &lt; 0'])
    const result = await repairMathDocument(source, async (formulas) =>
      Object.fromEntries(formulas.map((f) => [f.id, 'A < 0']))
    )
    expect(result.markdown).toBe(source.replace('$A &lt; 0$', '$A < 0$'))
    expect(result.changed).toBe(1)
  })
  it('non chiama Gemini quando non ci sono errori', async () => {
    const result = await repairMathDocument('$x^2$ e `codice`', async () => {
      throw new Error('Non chiamare')
    })
    expect(result.changed).toBe(0)
  })
  it('copre display, delimitatori alternativi e matematica Mermaid', async () => {
    const text =
      '\\[A &lt; 0\\]\n\n$$B &gt; 0$$\n\n```mermaid\nflowchart LR\nA["$C &lt; 0$"]\n```'
    expect(brokenFormulas(text).map((f) => f.latex)).toEqual([
      'A &lt; 0',
      'B &gt; 0',
      'C &lt; 0'
    ])
    const result = await repairMathDocument(text, async (formulas) =>
      Object.fromEntries(
        formulas.map((f) => [
          f.id,
          f.latex.replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        ])
      )
    )
    expect(brokenFormulas(result.markdown)).toEqual([])
  })
  it.each([{}, { extra: 'x' }, null, [], 'x'])(
    'rifiuta risposte incomplete o non strutturate: %j',
    async (reply) => {
      await expect(
        repairMathDocument(source, async () => reply)
      ).rejects.toThrow('Riparazione non applicata')
    }
  )
  it('rifiuta formule ancora errate e delimitatori che altererebbero il Markdown', async () => {
    for (const latex of ['A &lt; 0', 'A $x$'])
      await expect(
        repairMathDocument(source, async (formulas) => ({
          [formulas[0].id]: latex
        }))
      ).rejects.toThrow('Riparazione non applicata')
  })
})

describe('timer su tablet o libro', () => {
  async function fixture(at = '2026-12-06T10:00:00Z') {
    const directory = await mkdtemp(join(tmpdir(), 'lezionify-external-test-'))
    directories.push(directory)
    const file = join(directory, 'timer.json'),
      saved = new Map<string, StudySession>()
    let now = Date.parse(at),
      fail = false
    const write = async (sessions: StudySession[], removed: string[] = []) => {
      if (fail) throw new Error('disk')
      for (const id of removed) saved.delete(id)
      for (const s of sessions) saved.set(s.id, structuredClone(s))
    }
    const make = () =>
      new ExternalStudyTimer(file, write, () => now, 'Europe/Rome')
    return {
      make,
      saved,
      advance: (ms: number) => {
        now += ms
      },
      fail: (v: boolean) => {
        fail = v
      }
    }
  }
  it('salva una sola volta, esclude pause e recupera in pausa senza tempo offline', async () => {
    const f = await fixture(),
      timer = f.make()
    await timer.command({ type: 'start', courseCode: 'GAME' })
    f.advance(5000)
    await timer.tick()
    await timer.tick()
    expect(
      [...f.saved.values()].reduce((s, v) => s + v.durationSeconds, 0)
    ).toBe(5)
    await timer.command({ type: 'pause' })
    f.advance(60000)
    await timer.tick()
    expect((await timer.state()).seconds).toBe(5)
    await timer.command({ type: 'resume' })
    f.advance(5000)
    await timer.tick()
    f.advance(3600000)
    const restarted = f.make()
    expect(await restarted.state()).toMatchObject({
      status: 'paused',
      seconds: 10,
      recovered: true
    })
    expect(
      [...f.saved.values()].reduce((s, v) => s + v.durationSeconds, 0)
    ).toBe(10)
    await restarted.command({ type: 'stop' })
    await restarted.command({ type: 'start', courseCode: 'ROB' })
    f.advance(5000)
    await restarted.tick()
    expect(
      [...f.saved.values()].reduce((s, v) => s + v.durationSeconds, 0)
    ).toBe(15)
  })
  it('divide a mezzanotte e non attribuisce pause allo studio', async () => {
    const f = await fixture('2026-12-06T22:59:58Z'),
      timer = f.make()
    await timer.command({ type: 'start', courseCode: 'GAME' })
    f.advance(5000)
    await timer.tick()
    expect(
      [...f.saved.values()].map((s) => [s.date, s.durationSeconds])
    ).toEqual([
      ['2026-12-06', 2],
      ['2026-12-07', 3]
    ])
    f.advance(60000)
    expect(await timer.tick()).toMatchObject({
      status: 'running',
      seconds: 65,
      suspendNotice: { addedSeconds: 60, capped: false }
    })
    expect(await timer.command({ type: 'discard-suspend' })).toMatchObject({
      status: 'running',
      seconds: 5
    })
  })
  it('elimina solo la sessione corrente, anche dopo checkpoint e riavvio', async () => {
    const f = await fixture(),
      timer = f.make()
    await timer.command({ type: 'start', courseCode: 'OLD' })
    f.advance(5000)
    await timer.tick()
    await timer.command({ type: 'stop' })
    await timer.command({ type: 'start', courseCode: 'GAME' })
    f.advance(5000)
    await timer.tick()
    expect(await timer.command({ type: 'discard' })).toMatchObject({
      status: 'idle',
      seconds: 0,
      courseCode: null
    })
    expect(
      [...f.saved.values()].map((s) => [s.courseCode, s.durationSeconds])
    ).toEqual([['OLD', 5]])
    const restarted = f.make()
    expect(await restarted.state()).toMatchObject({
      status: 'idle',
      seconds: 0
    })
    await restarted.command({ type: 'start', courseCode: 'NEW' })
    f.advance(5000)
    await restarted.tick()
    expect([...f.saved.values()].map((s) => s.courseCode)).toEqual([
      'OLD',
      'NEW'
    ])
  })
  it('riprende la cancellazione se lo storico fallisce senza riaccreditare checkpoint', async () => {
    const f = await fixture(),
      timer = f.make()
    await timer.command({ type: 'start', courseCode: 'GAME' })
    f.advance(5000)
    await timer.tick()
    f.fail(true)
    await expect(timer.command({ type: 'discard' })).rejects.toThrow('disk')
    f.fail(false)
    expect(await f.make().state()).toMatchObject({ status: 'idle', seconds: 0 })
    expect(f.saved.size).toBe(0)
  })
  it('consente No dopo un tentativo di salvataggio finale fallito', async () => {
    const f = await fixture(),
      timer = f.make()
    await timer.command({ type: 'start', courseCode: 'GAME' })
    f.advance(5000)
    await timer.tick()
    f.fail(true)
    await expect(timer.command({ type: 'stop' })).rejects.toThrow('disk')
    f.fail(false)
    expect(await timer.command({ type: 'discard' })).toMatchObject({
      status: 'idle',
      seconds: 0
    })
    expect(f.saved.size).toBe(0)
    expect(await f.make().state()).toMatchObject({ status: 'idle', seconds: 0 })
  })
  it('recupera un salvataggio interrotto per ID senza perdere o duplicare lo studio', async () => {
    const f = await fixture(),
      timer = f.make()
    await timer.command({ type: 'start', courseCode: 'GAME' })
    f.fail(true)
    f.advance(5000)
    await expect(timer.tick()).rejects.toThrow('disk')
    f.fail(false)
    const recovered = f.make()
    expect(await recovered.state()).toMatchObject({
      status: 'paused',
      seconds: 5
    })
    expect(
      [...f.saved.values()].reduce((s, v) => s + v.durationSeconds, 0)
    ).toBe(5)
  })
})
