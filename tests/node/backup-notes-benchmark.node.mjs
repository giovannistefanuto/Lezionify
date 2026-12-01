import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs'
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

import { parseResponse as parseGemini, jobsFromSources, reservation as geminiReservation } from '../../tools/backup_gemini_benchmark.mjs'

test('Gemini comparison preserves exact source and translation prompt while exposing native thinking settings',()=>{
 const source={id:'test',text:'Only this synthetic source.'}
 const plan={s0:{text:'Translate me',source:'Translate me',prefix:'unused',literals:[]}}
 const jobs=jobsFromSources([source],{notes:'Frozen notes',translation:'Frozen translation'},{test:{plan,envelope:{}}})
 assert.equal(jobs[0].contents,source.text)
 assert.equal(jobs[0].systemInstruction,'Frozen notes')
 assert.equal(jobs[0].thinkingLevel,'HIGH')
 assert.equal(jobs[1].thinkingLevel,'LOW')
 assert.deepEqual(JSON.parse(jobs[1].contents),{s0:'Translate me'})
 assert.ok(geminiReservation(jobs[1])>=16384*7.5/1e6)
})
test('Gemini costs include thoughts but private reasoning is excluded from saved text',()=>{
 const response={modelVersion:'gemini-4-hydrogen',candidates:[{finishReason:'STOP',content:{parts:[{thought:true,text:'PRIVATE_THOUGHT'},{text:'Answer'}]}}],usageMetadata:{promptTokenCount:1000,candidatesTokenCount:200,thoughtsTokenCount:300,totalTokenCount:1500}}
 const result=parseGemini(response)
 assert.equal(result.text,'Answer')
 assert.equal(result.complete,true)
 assert.equal(result.costUsdWithoutCacheDiscount,.00525)
 assert.ok(!JSON.stringify(result).includes('PRIVATE_THOUGHT'))
 assert.equal(parseGemini({...response,candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:'Partial'}]}}]}).complete,false)
 assert.equal(parseGemini({...response,usageMetadata:undefined}).costUsdWithoutCacheDiscount,null)
})

import profileHelper from '../../tools/backup_gemini_profile.cjs'

test('isolated credential profile copies only the encrypted master-key field and leaves source unchanged',()=>{
 const directory=mkdtempSync(join(tmpdir(),'lz-gemini-profile-'))
 try{
  const source=join(directory,'source'),target=join(directory,'isolated')
  mkdirSync(source);mkdirSync(target)
  const original=JSON.stringify({os_crypt:{encrypted_key:'SYNTHETIC_ENCRYPTED_MASTER',audit_enabled:true},privateProfileId:'DO_NOT_COPY'})
  writeFileSync(join(source,'Local State'),original)
  writeFileSync(join(target,'Local State'),JSON.stringify({existingPreference:7}))
  profileHelper.prepareProfile(source,target)
  assert.equal(readFileSync(join(source,'Local State'),'utf8'),original)
  assert.deepEqual(JSON.parse(readFileSync(join(target,'Local State'),'utf8')),{existingPreference:7,os_crypt:{encrypted_key:'SYNTHETIC_ENCRYPTED_MASTER'}})
 }finally{rmSync(directory,{recursive:true,force:true})}
})
