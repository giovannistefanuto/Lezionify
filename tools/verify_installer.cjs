// Verify the local Windows package against the exact build and preserved installer.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const asar = require('@electron/asar')
const assert = require('node:assert/strict')
const root = process.cwd()
const backups = path.join(root, 'local-artifacts', 'installer-backups')
const backup = path.resolve(process.argv[2] || path.join(backups, '20261022-diciassette-rag'))
assert(backup.startsWith(backups + path.sep), 'Unexpected backup directory')
const archive = path.join(root, 'dist', 'win-unpacked', 'resources', 'app.asar')
const setupName = `Lezionify-Setup-${require('../package.json').version}.exe`
const setup = path.join(root, 'dist', setupName)
const hash = async (file, algorithm = 'sha256', encoding = 'hex') => {
  const value = crypto.createHash(algorithm)
  for await (const chunk of fs.createReadStream(file)) value.update(chunk)
  return value.digest(encoding)
}
function files(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(item => item.isDirectory() ? files(path.join(directory, item.name)) : [path.join(directory, item.name)])
}
async function main() {
  require('./verify_youtube_tools.cjs').verifyYoutubeTools(path.join(root, 'dist/win-unpacked/resources/youtube-tools'))
  const branding = require('node:child_process').spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'tools/verify_windows_identity.ps1'), '-Mode', 'Package'], { windowsHide: true, encoding: 'utf8' })
  assert(branding.status === 0, 'Windows branding verification failed: ' + branding.stdout + branding.stderr)
  assert(asar.extractFile(archive, path.normalize('out/main/app-icon.png')).equals(fs.readFileSync(path.join(root, 'resources/icon.png'))), 'Window icon missing or changed in ASAR')
  const entries = asar.listPackage(archive).map(item => item.replaceAll('\\', '/').replace(/^\//, ''))
  assert(entries.every(item => item === 'package.json' || item === 'node_modules' || item.startsWith('node_modules/') || item === 'out' || item.startsWith('out/')), 'Unexpected top-level package content')
  assert(!entries.some(item => /(^|\/)(local-artifacts|\.library-data|settings\.json|library\.json|app\.log|scratchpad\.json)(\/|$)/.test(item)), 'Private artifact packaged')
  let verifiedBuildFiles = 0
  let javascript = ''
  for (const source of files(path.join(root, 'out'))) {
    const name = path.relative(root, source).replaceAll('\\', '/')
    const original = fs.readFileSync(source)
    const packed = asar.extractFile(archive, path.normalize(name))
    assert(original.equals(packed), 'Build/package mismatch: ' + name)
    verifiedBuildFiles++
    if (name.endsWith('.js') && !name.includes('translation-runtime')) javascript += packed.toString('utf8')
  }
  for (const marker of ['Risposta media: tra 200 e 400 parole.', '08:00', '17:30', 'Copia appunti', 'publishToGithub', 'legacyPublishingCourseCodes', 'responseJsonSchema', 'Elabora archivio', 'gemini_recovery_wait', 'lectureOrdinal', 'Riprova domanda']) assert(javascript.includes(marker), 'Missing feature: ' + marker)
  for (const marker of ['Consulta il corso', 'Ricerche recenti', 'Materiali del corso', 'course-history', 'course-materials']) assert(javascript.includes(marker), 'Missing consultation start: ' + marker)
  if (process.argv.includes('--app-update')) {
    for (const marker of ['update:state', 'update:download', 'update:install', 'Aggiornamenti di Lezionify', 'Aggiorna ora', 'app-update-receipt.json', 'archive:clear-pipeline', 'archive:cancel-qna', 'Svuota coda', 'Lavoro sospeso per il Q&A', 'Risposta interrotta per aggiornamento'])
      assert(javascript.includes(marker), 'Missing updater feature: ' + marker)
    const metadata = JSON.parse(asar.extractFile(archive, 'package.json').toString('utf8'))
    const updaterMetadata = JSON.parse(asar.extractFile(archive, path.normalize('node_modules/electron-updater/package.json')).toString('utf8'))
    assert.equal(metadata.version, require('../package.json').version, 'Packaged app version mismatch')
    assert.equal(updaterMetadata.version, '6.8.9', 'Pinned updater missing from runtime')
    const feed = require('js-yaml').load(fs.readFileSync(path.join(root, 'dist/win-unpacked/resources/app-update.yml'), 'utf8'))
    assert.equal(feed.provider, 'github')
    assert.equal(feed.owner, 'giovannistefanuto')
    assert.equal(feed.repo, 'Lezionify')
    require('./validate_release.cjs').validateRelease(root, true)
  }
  if (process.argv.includes('--repetition')) {
    for (const marker of ['Registratore USB', 'Usa invece l’ultimo audio per Ripasso', 'RIPETERE', 'Cambia appunti', 'Riprendi sessione', 'Cosa hai capito bene', 'Difficoltà che hai superato', 'Cosa devi rivedere', 'repetition:start', 'repetition:resume']) assert(javascript.includes(marker), 'Missing repetition feature: ' + marker)
  }
  if (process.argv.includes('--study-nov13')) {
    for (const marker of ['Sette giorni precedenti', 'Media per giorno della settimana', 'Questa settimana', 'Salva schema nella cartella iCloud', 'È già salvato'])
      assert(javascript.includes(marker), 'Missing November 13 feature: ' + marker)
  }
  if (process.argv.includes('--ipad')) {
    for (const marker of ['ipad:export', 'ipad:status', 'ipad-diagrams.json', 'lezionify-schema-',
      'Invia automaticamente gli schemi tramite Foto di iCloud', 'e 10 secondi sul paragrafo corrente',
      'Schema salvato nella cartella iCloud', 'Apri log di sistema'])
      assert(javascript.includes(marker), 'Missing iPad export feature: ' + marker)
  }
  if (process.argv.includes('--study-nov4')) {
    for (const marker of ['repetition:credit-reading', 'repetition-audio:', 'audioRecordedAt',
      'Durata o data della ripetizione non valida.', '.markdown-body > .markdown-alert', 'Registra tempo di studio'])
      assert(javascript.includes(marker), 'Missing November study improvement: ' + marker)
  }
  if (process.argv.includes('--study-nov9')) {
    for (const marker of ['La mia giornata', 'study:observe', 'history-v2', 'Tempo non salvato.', 'Copertura successiva osservata'])
      assert(javascript.includes(marker), 'Missing November 9 study improvement: ' + marker)
  }
  if (process.argv.includes('--study-nov8')) {
    for (const marker of ['Stima del tempo di studio', 'study-estimate-trigger', 'lezionify-study-tick',
      'lezionify.study-forecast.history.v1', 'Margine statistico non disponibile', 'Livello nominale 90%'])
      assert(javascript.includes(marker), 'Missing November 8 study improvement: ' + marker)
  }
  if (process.argv.includes('--study-oct28')) {
    for (const marker of ['Dizionario italiano', 'Cerca online per questa domanda', 'Rigenera sezione', 'Conferma sostituzione', 'Aggiorna ENG con Gemini', 'Osserva il mio ritmo', 'Sottolineatura', 'section-preview', 'queuedImportLectureIds', 'paragraph-samples.v1']) assert(javascript.includes(marker), 'Missing study improvement: ' + marker)
    const corpus = JSON.parse(require('node:zlib').gunzipSync(asar.extractFile(archive, path.normalize('out/renderer/dictionaries/ita-ita.json.gz'))).toString('utf8'))
    assert(corpus.entries.length === 68755 && corpus.license === 'CC BY-SA 4.0', 'Italian monolingual corpus missing or incomplete')
    for (const name of ['italian-LICENSE', 'italian-ATTRIBUTION', 'italian-README.txt']) assert(asar.extractFile(archive, path.normalize('out/renderer/dictionaries/' + name)).length > 50, 'Italian corpus attribution missing: ' + name)
  }
  if (process.argv.includes('--study-oct29')) {
    for (const marker of ['Verifica con Gemini', 'repetition:answer', 'esercizi.json', 'Risposta agli esercizi', 'Verifica della comprensione']) assert(javascript.includes(marker), 'Missing October 29 feature: ' + marker)
  }
  assert(fs.statSync(path.join(archive + '.unpacked', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')).size > 1000000, 'FFmpeg missing')
  assert(entries.some(item => item.startsWith('out/main/translation-runtime/') && item.endsWith('.wasm')), 'Offline runtime missing')
  if (process.argv.includes('--rag')) {
    for (const name of ['embedding-worker.cjs', 'pdf-worker.cjs', 'pdf-layout.cjs']) assert(fs.statSync(path.join(archive + '.unpacked', 'out/main/course-rag', name)).size > 100, 'RAG worker not unpacked: ' + name)
    assert(fs.statSync(path.join(archive + '.unpacked', 'node_modules/onnxruntime-node/bin/napi-v6/win32/x64/onnxruntime_binding.node')).size > 10000, 'ONNX native binding missing')
    for (const marker of ['grounding_review', 'Prepara / riprendi indice locale', 'Numero lezione non valido.', 'corpusRevision']) assert(javascript.includes(marker), 'Missing RAG feature: ' + marker)
    const runtime = JSON.parse(fs.readFileSync(path.join(root, 'local-artifacts/rag-package-2026-10-23/runtime.json'), 'utf8'))
    assert(runtime.result === 'PASS' && runtime.pdfWorker && runtime.inferenceNetworkBlocked, 'Packaged RAG diagnostic did not pass')
    assert.equal(runtime.asarSha256, await hash(archive), 'RAG runtime report refers to a different ASAR')
    assert.equal(runtime.runtimeSha256, await hash(path.join(root, 'dist/win-unpacked/Lezionify.exe')), 'RAG runtime report refers to another executable')
    const corruption = JSON.parse(fs.readFileSync(path.join(root, 'local-artifacts/rag-package-2026-10-23/corrupt-model.json'), 'utf8'))
    assert(corruption.modelCorruptionRejected && corruption.asarSha256 === runtime.asarSha256, 'Corrupt-model rejection not checked on this package')
    const download = JSON.parse(fs.readFileSync(path.join(root, 'local-artifacts/rag-package-2026-10-23/download-model.json'), 'utf8'))
    assert(download.result === 'PASS' && download.modelPreparation === 'explicit-public-download' && download.asarSha256 === runtime.asarSha256, 'Explicit public-model download not checked on this package')
    const embedded = JSON.parse(fs.readFileSync(path.join(root, 'local-artifacts/rag-package-2026-10-23/nsis-payload.json'), 'utf8'))
    assert(embedded.result === 'PASS' && embedded.asarSha256 === runtime.asarSha256 && embedded.setupSha256 === await hash(setup), 'Embedded NSIS payload differs from verified runtime')
  }
  const manifest = fs.readFileSync(path.join(root, 'dist', 'latest.yml'), 'utf8')
  const sha512 = await hash(setup, 'sha512', 'base64')
  assert(manifest.includes(sha512), 'Manifest SHA512 mismatch')
  assert(manifest.includes(String(fs.statSync(setup).size)), 'Manifest size mismatch')
  assert(fs.statSync(setup + '.blockmap').size > 0, 'Blockmap missing')
  const saved = JSON.parse(fs.readFileSync(path.join(backup, 'backup.json'), 'utf8'))
  for (const item of saved.files) assert.equal(await hash(path.join(backup, item.name)), item.sha256, 'Backup mismatch: ' + item.name)
  const result = { verifiedBuildFiles, setupBytes: fs.statSync(setup).size, setupSha256: await hash(setup), manifestSha512: sha512, backupFilesVerified: saved.files.length, runtimeVerified: true, noPrivateArtifacts: true, featuresVerified: true }
  if (!process.argv.includes('--report-only')) fs.writeFileSync(path.join(backup, 'verification.json'), JSON.stringify(result, null, 2) + '\n')
  console.log(JSON.stringify(result, null, 2))
}
main().catch(error => { console.error('Installer verification failed: ' + error.message); process.exitCode = 1 })
