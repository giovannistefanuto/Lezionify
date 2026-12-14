export interface ParagraphFeatures { words: number; numbers: number; formulas: number; boldWords?: number; position?: number; note?: boolean; tokens?: string[] }
export interface ParagraphSample extends ParagraphFeatures { document: string; day: string; seconds: number; key?: string }
const median = (items: number[]) => { const sorted = [...items].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)] }
interface StyleFactors { bold: number; position: number; note: number }
const neutral: StyleFactors = { bold: 0, position: 0, note: 0 }
const bounded = (value: number | undefined, maximum: number) => Number.isFinite(value) ? Math.max(0, Math.min(maximum, value!)) : 0
const weight = (item: ParagraphFeatures, factor: number, style = neutral) => Math.max(1,
  (item.words + factor * (item.numbers + item.formulas * 8) + style.bold * bounded(item.boldWords, item.words)) *
  (1 - style.position * bounded(item.position, 1)) * (item.note === true ? 1 - style.note : 1))
export function paragraphFeatures(text: string, formulas = 0): ParagraphFeatures {
  return { words: text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0, numbers: text.match(/\d+(?:[.,]\d+)?/g)?.length ?? 0, formulas, tokens: lexicalTokens(text) }
}

/** Local opaque identifiers, never words or paragraph text. Not an anonymization boundary. */
export function lexicalTokens(text: string): string[] {
  return [...new Set((text.normalize('NFKC').toLocaleLowerCase().match(/\p{L}{3,}/gu) ?? []).map(word => {
    let hash = 2166136261
    for (const char of word) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619)
    return (hash >>> 0).toString(16).padStart(8, '0')
  }))].slice(0, 96)
}

const lexicalLesson = (sample: ParagraphSample) => sample.document.split(':')[0]
function lexicalFit(samples: ParagraphSample[], expected: (item: ParagraphFeatures) => number) {
  const counts = new Map<string, ParagraphSample[]>()
  for (const sample of samples) for (const token of new Set(sample.tokens ?? [])) {
    if (!/^[a-f0-9]{8}$/.test(token)) continue
    const list = counts.get(token) ?? []; list.push(sample); counts.set(token, list)
  }
  const factors = new Map<string, number>()
  for (const [token, present] of [...counts].sort((a, b) => b[1].length - a[1].length).slice(0, 128)) {
    const absent = samples.filter(sample => !sample.tokens?.includes(token))
    if (present.length < 6 || absent.length < 6 || present.length > samples.length * .8 || new Set(present.map(lexicalLesson)).size < 3) continue
    const residual = (sample: ParagraphSample) => Math.log(Math.max(.25, Math.min(4, sample.seconds / Math.max(1, expected(sample)))))
    const effect = median(present.map(residual)) * .5
    factors.set(token, Math.max(-.18, Math.min(.18, effect)))
  }
  return (item: ParagraphFeatures) => {
    const effects = [...new Set(item.tokens ?? [])].flatMap(token => factors.has(token) ? [factors.get(token)!] : [])
      .sort((a, b) => Math.abs(b) - Math.abs(a)).slice(0, 4)
    return effects.length ? Math.max(.85, Math.min(1.15, Math.exp(effects.reduce((a, b) => a + b, 0) / effects.length))) : 1
  }
}

/** An optional, bounded correction to the existing model, validated on unseen lessons. */
export function lexicalCorrection(samples: ParagraphSample[], expectedFor: (train: ParagraphSample[]) => (item: ParagraphFeatures) => number) {
  const enriched = samples.filter(sample => Array.isArray(sample.tokens) && sample.tokens.length > 0)
  const documents = [...new Set(enriched.map(lexicalLesson))]
  const neutral = { enabled: false, multiplier: (_item: ParagraphFeatures) => 1 }
  if (enriched.length < 40 || documents.length < 5) return neutral
  let baseError = 0, correctedError = 0
  for (const document of documents) {
    const train = enriched.filter(sample => lexicalLesson(sample) !== document)
    const expected = expectedFor(train), correction = lexicalFit(train, expected)
    for (const sample of enriched.filter(sample => lexicalLesson(sample) === document)) {
      baseError += Math.abs(expected(sample) - sample.seconds)
      correctedError += Math.abs(expected(sample) * correction(sample) - sample.seconds)
    }
  }
  if (baseError <= 0 || correctedError >= baseError * .95) return neutral
  return { enabled: true, multiplier: lexicalFit(enriched, expectedFor(enriched)) }
}
export interface LocalPaceAdjustment {
  multiplier: number
  level: number
  trend: number
  count: number
}

/**
 * Bounded EWMA + damped trend on observed/expected ratios within the current document.
 * Requires at least two completed blocks so a single outlier cannot shift the forecast.
 */
export function localDocumentPace(ratios: number[]): LocalPaceAdjustment {
  const valid = ratios.filter((ratio) => Number.isFinite(ratio) && ratio > 0)
  if (valid.length < 2) return { multiplier: 1, level: 1, trend: 0, count: valid.length }
  const alpha = 0.45
  const beta = 0.3
  const phi = 0.6
  const clamped = valid.map((ratio) => Math.max(0.5, Math.min(2, ratio)))
  let level = clamped[0]
  let trend = 0
  for (let i = 1; i < clamped.length; i++) {
    const previous = level
    level = alpha * clamped[i] + (1 - alpha) * (level + phi * trend)
    trend = Math.max(-0.15, Math.min(0.15, beta * (level - previous) + (1 - beta) * phi * trend))
  }
  const projected = level + phi * trend
  const confidence = Math.min(0.75, (clamped.length - 1) / 5)
  const multiplier = Math.max(0.65, Math.min(1.65, 1 + confidence * (projected - 1)))
  return { multiplier, level, trend, count: clamped.length }
}

export function paragraphModel(samples: ParagraphSample[], day: string, currentDocument?: string) {
  const valid = samples.filter(item => Number.isFinite(item.seconds) && item.seconds >= 15 && item.seconds <= 7200 && Number.isFinite(item.words) && item.words >= 8 && Number.isFinite(item.numbers) && item.numbers >= 0 && Number.isFinite(item.formulas) && item.formulas >= 0)
  if (valid.length < 2 || valid.reduce((sum, item) => sum + item.seconds, 0) < 60) return null
  const documents = [...new Set(valid.map(item => item.document))]
  const error = (factor: number, style = neutral) => {
    const errors: number[] = []
    for (const document of documents) {
      const train = valid.filter(item => item.document !== document)
      if (!train.length) continue
      const rate = median(train.map(item => item.seconds / weight(item, factor, style)))
      for (const item of valid.filter(item => item.document === document)) errors.push(Math.abs(rate * weight(item, factor, style) - item.seconds))
    }
    return errors.length ? errors.reduce((a, b) => a + b, 0) / errors.length : Infinity
  }
  let factor = 0
  const baselineError = error(0)
  let validationError = baselineError
  if (documents.length >= 3 && valid.length >= 12) {
    for (const candidate of [0.5, 1, 2, 4]) {
      const candidateError = error(candidate)
      if (candidateError < validationError * 0.95) { factor = candidate; validationError = candidateError }
    }
  }
  let style = neutral
  const enriched = valid.filter(item => Number.isFinite(item.boldWords) && Number.isFinite(item.position) && typeof item.note === 'boolean')
  if (enriched.length >= 24 && new Set(enriched.map(item => item.document)).size >= 4) {
    for (const candidate of [
      { bold: 0.5, position: 0, note: 0 }, { bold: 1, position: 0, note: 0 },
      { bold: 0, position: 0.25, note: 0 }, { bold: 0, position: 0, note: 0.5 },
      { bold: 0.5, position: 0.25, note: 0.5 }
    ]) {
      const candidateError = error(factor, candidate)
      if (candidateError < validationError * 0.95) { style = candidate; validationError = candidateError }
    }
  }
  const rate = median(valid.map(item => item.seconds / weight(item, factor, style)))
  const lexical = lexicalCorrection(valid, train => {
    const trainingRate = median(train.map(item => item.seconds / weight(item, factor, style)))
    return features => trainingRate * weight(features, factor, style)
  })
  const today = valid.filter(item => item.day === day)
  const adjustment = today.length >= 3 ? Math.max(0.5, Math.min(2, (median(today.map(item => item.seconds / weight(item, factor, style))) / rate - 1) * Math.min(0.7, today.length / 20) + 1)) : 1
  const currentSamples = currentDocument
    ? valid
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => item.document === currentDocument && item.day === day)
        .sort((a, b) => {
          const posA = Number.isFinite(a.item.position) ? a.item.position! : a.index
          const posB = Number.isFinite(b.item.position) ? b.item.position! : b.index
          return posA !== posB ? posA - posB : a.index - b.index
        })
        .map(({ item }) => item)
    : []
  const localPace = localDocumentPace(
    currentSamples.map(item => item.seconds / Math.max(1, rate * weight(item, factor, style) * adjustment))
  )
  return { factor, style, lexical, localPace, samples: valid.length, documents: documents.length, provisional: documents.length < 3 || valid.length < 12,
    validationError: Number.isFinite(validationError) ? validationError : null, baselineError: Number.isFinite(baselineError) ? baselineError : null,
    predict: (features: ParagraphFeatures) => rate * weight(features, factor, style) * adjustment * localPace.multiplier * lexical.multiplier(features) }
}
