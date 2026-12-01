import { afterEach, expect, it, vi } from 'vitest'
import { GeminiRequestManager } from '../../electron/main/ai/geminiRequestManager'
import { GeminiError } from '../../electron/main/ai/geminiErrors'
import { DEFAULT_GEMINI_POLICY } from '../../electron/main/ai/geminiPolicy'
import { prepareTranslation } from '../../electron/main/ai/translationIntegrity'
import { translateDocument } from '../../electron/main/ai/translationDocument'
import { logger } from '../../electron/main/logger'

afterEach(() => vi.restoreAllMocks())

it('mostra il piano completo nel log della coda e distingue retry e riparazione', async () => {
  let now = 1_000_000
  const manager = new GeminiRequestManager({ ...DEFAULT_GEMINI_POLICY, rpmLimit: 1000 }, undefined, {
    now: () => now, sleep: async ms => { now += ms }
  })
  const logs = vi.spyOn(logger, 'info')
  const envelope = prepareTranslation(Array.from({ length: 18 }, (_, i) => `## ${i + 1}. Titolo\n\nTesto con $x$.`).join('\n\n'))
  let attempt = 0
  vi.spyOn(manager.getTransport(), 'getClient').mockReturnValue({ models: { generateContent: async (params: any) => {
    attempt++
    if (attempt === 1) throw new GeminiError({ category: 'timeout', isRetryable: true, isDailyQuota: false, sanitizedMessage: 'Timeout sintetico' })
    const source = JSON.parse(params.contents.split('SOURCE_DOCUMENT_JSON:\n')[1])
    if (attempt === 2) source.s0 = source.s0.replace(/@@LZ_[^@]+@@/, '')
    return { text: JSON.stringify(source), candidates: [{ finishReason: 'STOP' }] }
  } } } as never)
  await translateDocument({ manager, envelope, keys: [{ key: 'synthetic-only', quotaGroup: 'test' }], preferred: 'synthetic-model', fallbacks: [] })
  const queue = logs.mock.calls.filter(call => JSON.parse(call[2] || '{}').event === 'gemini_queue_enqueued')
  const progress = queue.map(call => JSON.parse(call[2]!).translationProgress)
  expect(progress).toEqual([
    { phase: 'initial', sectionCount: 18, batchIndex: 1, batchCount: 2, batchSectionCount: 16, completedSectionCount: 0, remainingSectionCount: 18, plannedRequestCount: 2 },
    { phase: 'initial', sectionCount: 18, batchIndex: 2, batchCount: 2, batchSectionCount: 2, completedSectionCount: 16, remainingSectionCount: 2, plannedRequestCount: 2 },
    { phase: 'repair', sectionCount: 18, batchIndex: 1, batchCount: 1, batchSectionCount: 1, completedSectionCount: 17, remainingSectionCount: 1, plannedRequestCount: 3 }
  ])
  expect(queue[0][1]).toContain('gruppo 1 di 2')
  expect(queue[0][1]).toContain('18 sezioni')
  expect(queue[2][1]).toContain('Riparazione')
  const summaries = logs.mock.calls.map(call => JSON.parse(call[2] || '{}')).filter(log => log.event === 'gemini_request_summary')
  expect(summaries.map(log => log.physicalRequests)).toEqual([2, 1, 1])
  expect(summaries[0].translationProgress).toEqual(progress[0])
  expect(JSON.stringify(queue)).not.toContain('Testo con')
})
