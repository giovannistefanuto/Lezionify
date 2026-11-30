import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promptConstant, integrityRuntime, restoreTranslation, translationBody, parseBenchmarkResponse, benchmarkRequest } from '../../tools/backup_notes_benchmark.mjs'

import { priorRisk } from '../../tools/backup_translation_low.mjs'

test('benchmark uses real prompt literals without executing the app', () => {
 assert.ok(promptConstant('SECTION_DEEP_SYSTEM_INSTRUCTION').includes('dispensa'))
 assert.throws(() => promptConstant('absent'), /prompt_constant_missing/)
})
test('production validator preserves formulas and code, rejects altered placeholders and missing sections', async () => {
 const directory = mkdtempSync(join(tmpdir(), 'lz-backup-'))
 try {
  const runtime = await integrityRuntime(directory)
  const envelope = runtime.prepareTranslation('### 1. Valore\n\nIl valore e $V=4$.\n\n```cpp\nint x = 7;\n```\n')
  const plan = runtime.prepareTranslationDocument(envelope)
  const body = translationBody(plan)
  const translated = JSON.parse(body.messages[1].content)
  for (const key of Object.keys(translated)) translated[key] = translated[key].replace('Valore', 'Value').replace('Il valore e', 'The value is')
  const output = restoreTranslation(runtime, envelope, plan, JSON.stringify(translated))
  assert.ok(output.includes('$V=4$'))
  assert.ok(output.includes('int x = 7;'))
  assert.ok(output.includes('The value is'))
  assert.throws(() => restoreTranslation(runtime, envelope, plan, '{}'), /sezioni mancanti/)
  assert.throws(() => restoreTranslation(runtime, envelope, plan, JSON.stringify(translated).replace('{', '{"s0":"duplicate",')), /duplicate/)
  assert.throws(() => restoreTranslation(runtime, envelope, plan, JSON.stringify(translated).replace(/@@LZ_[^@]+@@/, '$V=5$')))
 } finally { rmSync(directory, { recursive: true, force: true }) }
})

test('empty or truncated final text retains usage and finish without saving private reasoning', () => {
 const result = parseBenchmarkResponse({model:'mistral-large-4-0', choices:[{finish_reason:'length',message:{content:[{type:'thinking',thinking:'NEVER_SAVE_THIS'}]}}],usage:{prompt_tokens:100,completion_tokens:8192}})
 assert.equal(result.complete,false)
 assert.equal(result.finishReason,'length')
 assert.equal(result.usage.completion_tokens,8192)
 assert.equal(result.text,'')
 assert.ok(!JSON.stringify(result).includes('NEVER_SAVE_THIS'))
 assert.throws(()=>parseBenchmarkResponse({choices:[]}),/invalid_usage_unknown_charge/)
})

test('prior spend keeps full reservations for unknown requests and actual charges for saved failures', () => {
 const directory=mkdtempSync(join(tmpdir(),'lz-backup-budget-'))
 try{
  writeFileSync(join(directory,'unknown.attempt.json'),JSON.stringify({reservationUsd:.2}))
  writeFileSync(join(directory,'known.attempt.json'),JSON.stringify({reservationUsd:.3}))
  writeFileSync(join(directory,'known.json'),JSON.stringify({costUsdWithoutCacheDiscount:.1,complete:false}))
  assert.ok(Math.abs(priorRisk(directory)-.3)<1e-12)
 }finally{rmSync(directory,{recursive:true,force:true})}
})
test('new metadata request path sanitizes network failures and discards HTTP error bodies without retry', async()=>{
 let calls=0
 await assert.rejects(benchmarkRequest({},'SYNTHETIC',async()=>{calls++;return{ok:false,status:401,json(){throw new Error('PRIVATE')}}}),/^Error: http_401$/)
 assert.equal(calls,1)
 await assert.rejects(benchmarkRequest({},'SYNTHETIC',async()=>{throw new Error('PRIVATE')}),/^Error: network_or_timeout_no_retry$/)
})
