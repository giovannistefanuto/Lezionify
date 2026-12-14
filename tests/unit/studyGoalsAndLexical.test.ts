import { describe, expect, it } from 'vitest'
import {
  goalBlockAt,
  goalDwell,
  resolveGoal,
  type GoalAnchor
} from '../../src/utils/studyGoal'
import {
  lexicalTokens,
  paragraphFeatures,
  paragraphModel,
  type ParagraphSample
} from '../../src/utils/paragraphEstimate'

describe('traguardi nella dispensa', () => {
  const blocks = [
    { words: 10, section: 0 },
    { words: 80, section: 0 },
    { words: 10, section: 1 }
  ]
  const headings = [
    { level: 2, text: '1. Primo' },
    { level: 2, text: '2. Secondo' }
  ]
  const anchor: GoalAnchor = {
    language: 'it',
    fingerprint: 'source',
    index: 1,
    section: 0,
    headings,
    fraction: 1
  }
  it('misura metà e percentuali per parole, arrotondando alla fine del blocco', () => {
    expect(goalBlockAt(blocks, 0.5)).toBe(1)
    expect(goalBlockAt(blocks, 1)).toBe(2)
    expect(goalBlockAt(blocks, 0.05)).toBe(0)
  })
  it('conserva il paragrafo e rifiuta una fonte cambiata senza spostare la riga', () => {
    expect(resolveGoal(anchor, 'it', 'source', headings, blocks)).toBe(1)
    expect(resolveGoal(anchor, 'it', 'changed', headings, blocks)).toBeNull()
  })
  it('allinea una sezione numerata tra lingue e rifiuta outline incerti', () => {
    expect(
      resolveGoal(
        anchor,
        'en',
        'translation',
        [
          { level: 2, text: '1. First' },
          { level: 2, text: '2. Second' }
        ],
        blocks
      )
    ).toBe(1)
    expect(
      resolveGoal(
        anchor,
        'en',
        'translation',
        [{ level: 3, text: 'Unrelated' }],
        blocks
      )
    ).toBeNull()
  })
  it('richiede 30 secondi continui e azzera il conteggio su pausa o sospensione', () => {
    let seconds = 0
    for (let i = 0; i < 29; i++) seconds = goalDwell(seconds, 1, true)
    expect(seconds).toBe(29)
    expect(goalDwell(seconds, 1, true)).toBe(30)
    expect(goalDwell(seconds, 1, false)).toBe(0)
    expect(goalDwell(seconds, 60, true)).toBe(0)
  })
})

describe('lessico come solo aiuto al modello esistente', () => {
  const day = '2026-12-14'
  function samples(signal: boolean): ParagraphSample[] {
    return Array.from({ length: 60 }, (_, i) => ({
      document: 'lecture-' + Math.floor(i / 10),
      day,
      words: 100,
      numbers: 0,
      formulas: 0,
      tokens: lexicalTokens(i % 2 ? 'difficolta' : 'semplicita'),
      seconds: signal ? (i % 2 ? 110 : 90) : 100
    }))
  }
  it('non conserva parole in chiaro e normalizza maiuscole e duplicati', () => {
    expect(lexicalTokens('Esempio esempio ESEMPIO')).toHaveLength(1)
    expect(lexicalTokens('Esempio')[0]).toMatch(/^[a-f0-9]{8}$/)
    expect(lexicalTokens('Esempio')).not.toContain('esempio')
  })
  it('mantiene identica la previsione senza evidenza lessicale utile o con pochi dati', () => {
    expect(paragraphModel(samples(false), day)?.lexical.enabled).toBe(false)
    expect(
      paragraphModel(samples(true).slice(0, 30), day)?.lexical.enabled
    ).toBe(false)
    const bilingual = samples(true).map((sample, i) => ({
      ...sample,
      document: `same-lesson-${Math.floor(i / 20)}:source:${i % 2 ? 'it' : 'en'}`
    }))
    expect(paragraphModel(bilingual, day)?.lexical.enabled).toBe(false)
    const old = samples(true).map(({ tokens: _tokens, ...sample }) => sample)
    expect(paragraphModel(old, day)?.lexical.enabled).toBe(false)
  })
  it('apprende un segnale ripetuto tra lezioni senza sostituire né raddoppiare la base', () => {
    const model = paragraphModel(samples(true), day)!
    expect(model.lexical.enabled).toBe(true)
    const features = { ...paragraphFeatures('difficolta'), words: 100 }
    const neutral = model.predict({ ...features, tokens: [] })
    expect(model.predict(features)).toBeGreaterThan(
      model.predict({ ...features, tokens: lexicalTokens('semplicita') })
    )
    expect(model.predict(features)).toBeLessThanOrEqual(neutral * 1.15)
    expect(
      model.predict({ ...features, tokens: lexicalTokens('semplicita') })
    ).toBeGreaterThanOrEqual(neutral * 0.85)
  })
})
