import { readFileSync, writeFileSync, mkdirSync, existsSync, openSync, closeSync, unlinkSync, renameSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { parseEnv } from 'node:util'
import { build } from 'esbuild'
import ts from 'typescript'
import { configuration } from './mistral_qna_test.mjs'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const sha = value => createHash('sha256').update(value).digest('hex')
const save = (path, value) => { writeFileSync(path + '.tmp', JSON.stringify(value, null, 2)); renameSync(path + '.tmp', path) }
export function promptConstant(name, source = readFileSync(join(root, 'electron/main/gemini.ts'), 'utf8')) {
  const ast = ts.createSourceFile('gemini.ts', source, ts.ScriptTarget.Latest, true)
  for (const statement of ast.statements) if (ts.isVariableStatement(statement)) {
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText(ast) === name && ts.isNoSubstitutionTemplateLiteral(declaration.initializer)) return declaration.initializer.text
    }
  }
  throw new Error('prompt_constant_missing')
}
export const cases = [
  { id: 'bellman', text: `Trascrizione artificiale, nessun dato personale. Oggi facciamo valutazione di una politica fissa, non ottimizzazione. Abbiamo due stati A e B, senza scelte di azione, quindi questa politica e gia fissata. Da A si va sempre a B con ricompensa 1. Da B si resta in B con ricompensa 2. Il fattore di sconto gamma e 0.5. Scriviamo V_B=2+0.5 V_B, dunque V_B=4. Poi V_A=1+0.5 V_B=3. In forma matriciale P ha righe [0,1] e [0,1], r=[1,2] trasposto. Il sistema (I-gamma P)V=r ha I-gamma P con righe [1,-0.5] e [0,0.5]. Il determinante e 0.5. Per gamma minore di uno una matrice stocastica finita garantisce invertibilita, ma questo non certifica un buon condizionamento numerico per ogni problema. Attenzione: qui stiamo valutando la politica, non usando l operatore ottimo di Bellman. Il modello non contiene una durata per ogni transizione: non inventiamola.`, expected: ['V_B=4', 'V_A=3', 'det=0.5', 'fixed policy is not optimality', 'no invented duration'] },
  { id: 'dlt', text: `Trascrizione artificiale. La Direct Linear Transform per un omografia piana costruisce A h=0. Con almeno quattro corrispondenze non degeneri A ha otto righe e nove colonne nel caso minimo. h ha nove componenti e vale a meno di un fattore di scala diverso da zero. La soluzione h=0 va esclusa con un vincolo di norma uno. In presenza di rumore cerchiamo il vettore singolare destro della piu piccola singolarita: l ultima colonna di V, non di U, nella SVD A=U Sigma V trasposto. Non calcoliamo il determinante di una matrice otto per nove: il determinante non e definito. La normalizzazione delle coordinate migliora la stabilita pratica; non cambia il fatto che la soluzione e omogenea. Quattro punti allineati non determinano una omografia unica. Il docente non ha dato coordinate numeriche di punti, quindi non si puo inventare la matrice numerica H.`, expected: ['A is 8x9', 'nonzero scale', 'unit norm', 'right singular vector V', 'no determinant for rectangular matrix', 'no invented H'] },
  { id: 'cpp', text: `Trascrizione artificiale. Parliamo di proprieta esclusiva in C++ con std::unique_ptr<int>. Il frammento corretto e questo:\n#include <memory>\nauto a = std::make_unique<int>(7);\nauto b = std::move(a);\nDopo lo spostamento a e nullo, b possiede il valore sette. Non dereferenziare a. Copiare con auto b=a non e consentito perche il costruttore di copia di unique_ptr e cancellato. La distruzione di b libera automaticamente l oggetto se non ci sono ulteriori trasferimenti di proprieta. Questo e RAII: durata della risorsa legata alla durata del proprietario. Non e un esempio di proprieta condivisa e non c e un contatore dei riferimenti. Non abbiamo misurato tempi o memoria: non inventare benchmark.`, expected: ['a null after move', 'b owns 7', 'copy forbidden', 'RAII', 'no reference counting', 'no invented timings'] }
]
export async function integrityRuntime(directory) {
  const outfile = join(directory, 'integrity-runtime.mjs')
  await build({ stdin: { contents: `export {prepareTranslation,validateTranslationResponse,protectedTranslationSpans} from './electron/main/ai/translationIntegrity'; export {prepareTranslationDocument,restoreDocumentSection,readTranslationDocument} from './electron/main/ai/translationDocument';`, resolveDir: root }, bundle: true, platform: 'node', format: 'esm', packages: 'external', outfile, logLevel: 'silent' })
  return import(pathToFileURL(outfile).href + '?v=' + sha(readFileSync(outfile)))
}
export function translationBody(plan, instruction = promptConstant('TRANSLATION_SYSTEM_INSTRUCTION')) {
  return { ...configuration, max_tokens: 16384, response_format: { type: 'json_object' }, stream: false, messages: [
    { role: 'system', content: instruction + '\nReturn ONLY a JSON object with exactly the supplied section keys and translated strings. Copy every @@LZ_...@@ placeholder exactly, in the same order. No Markdown fences around JSON.' },
    { role: 'user', content: JSON.stringify(Object.fromEntries(Object.entries(plan).map(([k,v]) => [k,v.text]))) }
  ] }
}
export function restoreTranslation(runtime, envelope, plan, text) {
  const parsed = runtime.readTranslationDocument(plan, text)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || JSON.stringify(Object.keys(parsed).sort()) !== JSON.stringify(Object.keys(plan).sort())) throw new Error('translation_keys_invalid')
  const restored = Object.fromEntries(Object.entries(plan).map(([key, section]) => [key, runtime.restoreDocumentSection(section, parsed[key])]))
  return runtime.validateTranslationResponse(envelope, JSON.stringify(restored), 'STOP')
}

// Preserve finish/usage metadata even when the provider returns no final text.
export function parseBenchmarkResponse(body) {
 const choice = body?.choices?.[0], content = choice?.message?.content
 const text = typeof content === 'string' ? content : Array.isArray(content) ? content.filter(c => c.type === 'text').map(c => c.text || '').join('') : ''
 const usage = body?.usage
 if (!Number.isInteger(usage?.prompt_tokens) || usage.prompt_tokens < 0 || !Number.isInteger(usage?.completion_tokens) || usage.completion_tokens < 0) throw new Error('invalid_usage_unknown_charge')
 return { text, complete: choice?.finish_reason === 'stop' && !!text.trim(), finishReason: choice?.finish_reason ?? null, contentTypes: Array.isArray(content) ? content.map(c => c.type) : [typeof content], usage: { prompt_tokens: usage.prompt_tokens, completion_tokens: usage.completion_tokens }, actualModel: body.model ?? null, costUsdWithoutCacheDiscount: (usage.prompt_tokens * .7 + usage.completion_tokens * 2.1) / 1e6 }
}
export async function benchmarkRequest(body, key, fetcher = fetch) {
 let response
 try { response = await fetcher('https://api.mistral.ai/v1/chat/completions', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(240000), headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }
 catch { throw new Error('network_or_timeout_no_retry') }
 if (!response.ok) throw new Error(`http_${response.status}`)
 let json
 try { json = await response.json() } catch { throw new Error('invalid_json_unknown_charge') }
 return parseBenchmarkResponse(json)
}

export async function main(args = process.argv.slice(2)) {
  const live = args.includes('--live')
  if (args.some(arg => arg !== '--live')) throw new Error('invalid_args')
  const previousDirectory = join(root, 'local-artifacts/backup-notes-benchmark/mistral-20261130')
  const directory = join(root, 'local-artifacts/backup-notes-benchmark/mistral-20261130-v2')
  // Explicitly reviewed new experiment: retain the first translation's unknown charge.
  const previousNotes = JSON.parse(readFileSync(join(previousDirectory, 'bellman-notes.json'), 'utf8'))
  const previousAttempt = JSON.parse(readFileSync(join(previousDirectory, 'bellman-translation.attempt.json'), 'utf8'))
  const priorRiskUsd = previousNotes.costUsdWithoutCacheDiscount + previousAttempt.reservationUsd
  const prompts = { notes: promptConstant('SECTION_DEEP_SYSTEM_INSTRUCTION'), translation: promptConstant('TRANSLATION_SYSTEM_INSTRUCTION') }
  mkdirSync(directory, { recursive: true })
  const runtime = await integrityRuntime(directory)
  const signature = sha(readFileSync(fileURLToPath(import.meta.url)) + JSON.stringify(cases) + JSON.stringify(configuration) + promptConstant('SECTION_DEEP_SYSTEM_INSTRUCTION') + prompts.translation + readFileSync(join(directory, 'integrity-runtime.mjs')))
  if (!live) { console.log(JSON.stringify({ dryRun: true, synthetic: true, cases: cases.length, requests: 5, reusedNotes: 1, priorRiskUsd, model: configuration.model, budgetUsd: 1, signature })); return }
  const key = parseEnv(readFileSync(join(root, '.env.mistral-test'), 'utf8').replace(/^\uFEFF/, '')).MISTRAL_API_KEY?.trim()
  if (!key) throw new Error('key_missing')
  const lockPath = join(directory, 'runner.lock'), lock = openSync(lockPath, 'wx')
  try {
    writeFileSync(lock, String(process.pid))
    const manifestPath = join(directory, 'manifest.json')
    if (existsSync(manifestPath) && JSON.parse(readFileSync(manifestPath, 'utf8')).signature !== signature) throw new Error('configuration_changed')
    save(manifestPath, { signature, configuration, translationConfiguration: { ...configuration, max_tokens: 16384, response_format: {type:'json_object'} }, priorRiskUsd, prompts, budgetUsd: 1, synthetic: true, createdAt: new Date().toISOString() })
    const results = []
    let charged = priorRiskUsd
    for (const c of cases) for (const stage of ['notes', 'translation']) {
      const resultPath = join(directory, `${c.id}-${stage}.json`)
      if (c.id === 'bellman' && stage === 'notes' && !existsSync(resultPath)) save(resultPath, { ...previousNotes, reusedFrom: 'mistral-20261130', costUsdWithoutCacheDiscount: 0, originalCostUsd: previousNotes.costUsdWithoutCacheDiscount })
      if (existsSync(resultPath)) {
        const previous = JSON.parse(readFileSync(resultPath, 'utf8'))
        if (!previous.complete || previous.valid === false) throw new Error('saved_result_requires_review')
        results.push(previous); charged += previous.costUsdWithoutCacheDiscount; continue
      }
      const attemptPath = join(directory, `${c.id}-${stage}.attempt.json`)
      if (existsSync(attemptPath)) throw new Error('ambiguous_attempt_no_resend')
      let envelope, plan
      if (stage === 'translation') {
        if (!results.find(r => r.id === c.id && r.stage === 'notes')?.valid) continue
        envelope = runtime.prepareTranslation(results.find(r => r.id === c.id && r.stage === 'notes').text)
        plan = runtime.prepareTranslationDocument(envelope)
      }
      const body = stage === 'notes' ? { ...configuration, stream: false, messages: [{ role: 'system', content: prompts.notes }, { role: 'user', content: c.text }] } : translationBody(plan, prompts.translation)
      const reserve = ((Buffer.byteLength(JSON.stringify(body.messages)) + 1024) * 0.7 + body.max_tokens * 2.1) / 1e6
      if (charged + reserve > 1) throw new Error('budget_exceeded')
      save(attemptPath, { at: new Date().toISOString(), requestHash: sha(JSON.stringify(body)), reservationUsd: reserve, state: 'started', ...(plan ? { plan, envelope } : {}) })
      const started = performance.now()
      let response
      try { response = await benchmarkRequest(body, key) } catch (error) {
        save(attemptPath, { state: 'failed_or_unknown', category: error.message, reservationUsd: reserve, elapsedMs: performance.now() - started }); throw error
      }
      // Keep provider results before validation; no retry or accidental duplicate sends.
      const result = { ...response, id: c.id, stage, elapsedMs: performance.now() - started, at: new Date().toISOString(), requestHash: sha(JSON.stringify(body)), valid: null }
      save(resultPath, result)
      if (!response.complete || response.actualModel !== configuration.model) { result.valid = false; save(resultPath, result); charged += response.costUsdWithoutCacheDiscount; results.push(result); console.log(JSON.stringify({id:c.id, stage, valid:false, finishReason:response.finishReason})); continue }
      try {
        result.valid = stage === 'notes' ? /^### /m.test(response.text) && !/^#{1,2} /m.test(response.text) : true
        if (stage === 'translation') result.restoredMarkdown = restoreTranslation(runtime, envelope, plan, response.text)
      } catch { result.valid = false }
      save(resultPath, result)
      charged += response.costUsdWithoutCacheDiscount
      results.push(result)
      console.log(JSON.stringify({ id: c.id, stage, complete: result.complete, valid: result.valid, seconds: result.elapsedMs / 1000, costUsd: result.costUsdWithoutCacheDiscount }))
      // Validation failures are retained; independent cases can still be measured.
    }
    save(join(directory, 'summary.json'), { completed: results.length, valid: results.filter(r=>r.valid).length, totalCostUsdWithPriorReservation: charged, priorRiskUsd, results: results.map(({text,restoredMarkdown,...r}) => r), note: 'Synthetic section-level pilot; semantic review required; no app integration or full-lecture SLA.' })
  } finally { closeSync(lock); unlinkSync(lockPath) }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => {
  console.error(JSON.stringify({ error: /^[a-z0-9_]+$/.test(error.message) ? error.message : 'local_or_provider_error_sanitized' })); process.exitCode = 1
})
