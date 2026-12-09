import { useEffect, useRef, useState } from 'react'
import type { AudioImportSelection } from '../../shared/audioImport'
import type { CourseDefinition, ImportSummary } from '../../shared/archive'

export function AudioImportModal({ selection, courses, onClose, onImported }: {
  selection: AudioImportSelection; courses: CourseDefinition[]; onClose: () => void; onImported: (result: ImportSummary) => void
}) {
  const [files, setFiles] = useState(selection.files)
  const [queueAfterImport, setQueueAfterImport] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  async function close() {
    if (pending.current) return
    await window.archive.cancelAudioImport(selection.token)
    onClose()
  }
  async function save() {
    if (pending.current) return
    pending.current = true; setBusy(true); setError('')
    try {
      const result = await window.archive.confirmAudioImport(selection.token, files.map(({ id, courseCode, recordedAt, title }) => ({ id, courseCode, recordedAt, title })), queueAfterImport)
      onImported(result); onClose()
    } catch {
      setError('Importazione non riuscita. Controlla corso e data/ora; se la selezione è scaduta, chiudi e scegli di nuovo i file.')
    } finally { pending.current = false; setBusy(false) }
  }
  return <dialog ref={dialog} className="audio-import-dialog" aria-labelledby="audio-import-title" onCancel={event => { event.preventDefault(); void close() }}>
    <form className="audio-import-form" onSubmit={event => { event.preventDefault(); void save() }}>
      <div className="audio-import-header">
        <h2 id="audio-import-title">Importa audio · Corso e registrazione</h2>
        <p>Controlla corso, data e ora prima di importare. Scegli esplicitamente se conservare solo i file locali o inviarli anche alla coda AI.</p>
      </div>
      <div className="audio-import-body">
        {!files.length && <p>Nessun file audio supportato nella selezione.</p>}
        {files.map((file, index) => <fieldset key={file.id} disabled={busy}>
          <legend>{file.name}</legend>
          <label>Corso <select value={file.courseCode ?? ''} onChange={event => setFiles(current => current.map((item, i) => i === index ? { ...item, courseCode: event.target.value || null } : item))}>
            <option value="">Senza corso</option>
            {file.courseCode && !courses.some(course => course.code === file.courseCode) && <option value={file.courseCode}>{file.courseCode}</option>}
            {courses.map(course => <option key={course.code} value={course.code}>{course.name}</option>)}
          </select></label>
          {file.matchedCourseCode && <small>Suggerimento orario iniziale: {file.matchedCourseCode} · confidenza {file.confidencePercentage}% · {file.matchReason}. Controlla corso e data prima di confermare.</small>}
          <label>Titolo (facoltativo) <input maxLength={240} value={file.title ?? ''} onChange={event => setFiles(current => current.map((item, i) => i === index ? { ...item, title: event.target.value } : item))} /></label>
          <label>Data e ora di registrazione <input type="datetime-local" required value={file.recordedAt} onChange={event => setFiles(current => current.map((item, i) => i === index ? { ...item, recordedAt: event.target.value } : item))} /></label>
        </fieldset>)}
      </div>
      <div className="audio-import-footer">
        <label><input type="checkbox" checked={queueAfterImport} disabled={busy} onChange={event => setQueueAfterImport(event.target.checked)} /> Aggiungi alla coda AI · invia audio e testi a Gemini</label>
        {error && <p role="alert">{error}</p>}
        <div className="audio-import-actions">
          <span className="audio-import-summary">{files.length} {files.length === 1 ? 'file audio' : 'file audio'} · {queueAfterImport ? 'Archivio locale + coda AI' : 'Solo archivio locale'}</span>
          <button type="button" className="secondary-button" disabled={busy} onClick={() => void close()}>Annulla</button>
          <button type="submit" className="primary-button" disabled={busy || !files.length}>{busy ? 'Importazione…' : 'Conferma e importa'}</button>
        </div>
      </div>
    </form>
  </dialog>
}
