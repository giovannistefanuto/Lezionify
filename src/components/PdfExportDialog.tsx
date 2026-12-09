import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { CourseDefinition, Lecture } from '../../shared/archive'
import type { PdfExamNotesMode, PdfExportProgress, PdfExportRequest } from '../../shared/pdfExport'
import { lectureTitle } from '../../shared/lectureTitles'
import './pdfExportDialog.css'

export function PdfExportDialog({
  initialLanguage,
  initialCourse,
  onClose
}: {
  initialLanguage: 'it' | 'en'
  initialCourse?: string
  onClose: () => void
}) {
  const [lectures, setLectures] = useState<Lecture[]>([])
  const [courses, setCourses] = useState<Record<string, CourseDefinition>>({})
  const [course, setCourse] = useState(initialCourse ?? 'tutti')
  const [kind, setKind] = useState('all')
  const [selected, setSelected] = useState(new Set<string>())
  const [language, setLanguage] = useState(initialLanguage)
  const [examNotesMode, setExamNotesMode] = useState<PdfExamNotesMode>('include')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<PdfExportProgress | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const pending = useRef(false)
  const panel = useRef<HTMLElement>(null)
  const alive = useRef(true)
  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [items, settings] = await Promise.all([
        window.archive.listLectures(),
        window.archive.getSettings()
      ])
      if (!alive.current) return
      setLectures(
        items.sort(
          (a, b) =>
            (a.recordedAt ?? a.importedAt).localeCompare(
              b.recordedAt ?? b.importedAt
            ) || a.id.localeCompare(b.id)
        )
      )
      setCourses(settings.courses ?? {})
    } catch {
      if (alive.current) setError('Elenco non disponibile. Riprova.')
    } finally {
      if (alive.current) setLoading(false)
    }
  }, [])
  useEffect(() => {
    alive.current = true
    void load()
    return () => {
      alive.current = false
    }
  }, [load])
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
  }, [])
  useEffect(() => {
    const unsubscribe = window.archive.onPdfExportProgress?.((next) => {
      if (alive.current && pending.current) setProgress(next)
    })
    return () => {
      unsubscribe?.()
    }
  }, [])
  const entries = lectures.filter(item =>
    (course === 'tutti' || (item.courseCode ?? 'Senza corso') === course) &&
    (kind === 'all' || Boolean(item.isLaboratory) === (kind === 'lab')))
  const selectedEntries = entries.filter(item => selected.has(item.id))
  const allSelected = entries.length > 0 && selectedEntries.length === entries.length
  const codes = [
    ...new Set([
      ...Object.keys(courses),
      ...lectures.map((item) => item.courseCode ?? 'Senza corso')
    ])
  ].sort()
  const run = async (request: PdfExportRequest) => {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setProgress({ phase: 'preparing', message: 'Avvio esportazione…', percent: 5 })
    setError('')
    setMessage('')
    try {
      const result = await window.archive.exportNotesPdf(request)
      if (alive.current)
        setMessage(
          result.canceled
            ? 'Salvataggio annullato. La selezione è conservata.'
            : result.missingCount
              ? `PDF salvato. ${result.missingCount} dispense mancanti segnalate nel documento.`
              : 'PDF salvato.'
        )
    } catch (failure) {
      if (alive.current)
        setError(
          failure instanceof Error
            ? failure.message
            : 'Esportazione non riuscita. Riprova.'
        )
    } finally {
      pending.current = false
      if (alive.current) {
        setBusy(false)
        setProgress(null)
      }
    }
  }
  const title = (lecture: Lecture) => lectureTitle(lecture, 'it') || 'Lezione'
  const date = (item: Lecture) =>
    new Date(item.recordedAt ?? item.importedAt).toLocaleDateString('it-IT')
  return createPortal(
    <div
      className="pdf-export-overlay"
      onClick={(event) => {
        event.stopPropagation()
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <section
        ref={panel}
        className="pdf-export-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Esporta PDF"
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape' && !busy) {
            event.preventDefault()
            onClose()
          }
          if (event.key === 'Tab') {
            const controls = [
              ...panel.current!.querySelectorAll<HTMLElement>(
                'button:not(:disabled), input:not(:disabled), select:not(:disabled)'
              )
            ]
            const first = controls[0],
              last = controls.at(-1)
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault()
              last?.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault()
              first?.focus()
            }
          }
        }}
      >
        <header>
          <div>
            <h2>Esporta PDF</h2>
            <p>Dispense e pagine Note, pronte da salvare.</p>
          </div>
          <button
            disabled={busy}
            aria-label="Chiudi esportazione"
            onClick={onClose}
          >
            ×
          </button>
        </header>
        {loading ? <p role="status">Caricamento lezioni…</p> : <>
          <div className="pdf-export-filters">
            <label>Materia<select value={course} disabled={busy} onChange={event => setCourse(event.target.value)}>
              <option value="tutti">Tutte le materie</option>
              {codes.map(code => <option key={code} value={code}>{courses[code]?.name ? `${courses[code].name} (${code})` : code}</option>)}
            </select></label>
            <label>Tipo<select value={kind} disabled={busy} onChange={event => setKind(event.target.value)}>
              <option value="all">Tutte</option><option value="theory">Teoria</option><option value="lab">Laboratorio</option>
            </select></label>
            <label>Lingua<select value={language} disabled={busy} onChange={event => setLanguage(event.target.value as 'it' | 'en')}>
              <option value="it">Italiano</option><option value="en">Inglese</option>
            </select></label>
            <label>Note esame<select value={examNotesMode} disabled={busy} onChange={event => setExamNotesMode(event.target.value as PdfExamNotesMode)}>
              <option value="include">Includi nelle lezioni</option>
              <option value="exclude">Escludi dal PDF</option>
              <option value="summarize">Accorpa alla fine con Gemini</option>
            </select></label>
          </div>
          <div className="pdf-export-selection-actions">
            <button disabled={busy || !entries.length} onClick={() => setSelected(previous => {
              const next = new Set(previous)
              for (const item of entries) { if (allSelected) next.delete(item.id); else next.add(item.id) }
              return next
            })}>{allSelected ? 'Deseleziona tutto' : 'Seleziona tutto'}</button>
            <span>{selectedEntries.length} di {entries.length} selezionate</span>
          </div>
          <div className="pdf-export-list">
            {!entries.length && <p>Nessuna lezione per questi filtri.</p>}
            {entries.map(item => <label className="pdf-export-row" key={item.id}>
              <input type="checkbox" disabled={busy} checked={selected.has(item.id)} onChange={() => setSelected(previous => {
                const next = new Set(previous); if (next.has(item.id)) next.delete(item.id); else next.add(item.id); return next
              })} />
              <span><strong>{title(item)}</strong><small>{item.courseCode ?? 'Senza corso'} · {date(item)} · {item.isLaboratory ? 'Laboratorio' : 'Teoria'}
                {!(language === 'it' ? item.markdownFileName : item.markdownEnFileName) && ' · Dispensa mancante'}
              </small></span>
            </label>)}
          </div>
          <div className="pdf-export-footer-wrap">
            {error && (
          <p role="alert" className="pdf-export-status-line">
            {error}{' '}
            <button disabled={busy} onClick={() => void load()}>Riprova elenco</button>
          </p>
        )}
        {busy && progress && (
          <div className="pdf-export-progress" role="status" aria-live="polite">
            <div className="pdf-export-progress-head">
              <span className="pdf-export-progress-label">{progress.message}</span>
              {typeof progress.percent === 'number' && (
                <span className="pdf-export-progress-percent">{Math.round(progress.percent)}%</span>
              )}
            </div>
            <div
              className={`pdf-export-progress-track${progress.phase === 'rendering' || progress.phase === 'printing' || progress.phase === 'consolidating' ? ' is-animated' : ''}`}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress.percent ?? 0)}
              aria-label="Avanzamento esportazione PDF"
            >
              <div
                className="pdf-export-progress-fill"
                style={{ width: `${Math.max(4, Math.min(100, progress.percent ?? 10))}%` }}
              />
            </div>
          </div>
        )}
        {message && <p role="status" className="pdf-export-status-line">{message}</p>}
            {selectedEntries.some(item => !(language === 'it' ? item.markdownFileName : item.markdownEnFileName)) && <p className="pdf-export-missing-note">Le dispense mancanti saranno segnalate nel PDF. Nessuna traduzione automatica.</p>}
            <footer><button className="secondary-button" disabled={busy} onClick={onClose}>Annulla</button><small>Esporta solo la selezione visibile con questi filtri.</small>
              <button className="primary-button" disabled={busy || !selectedEntries.length} onClick={() => void run(selectedEntries.length === 1 ? {
                kind: 'lecture', lectureId: selectedEntries[0].id, language, examNotesMode
              } : { kind: 'selection', language, lectureIds: selectedEntries.map(item => item.id), examNotesMode })}>{busy ? 'Esportazione…' : 'Esporta'}</button>
            </footer>
          </div>
        </>}

      </section>
    </div>,
    document.fullscreenElement ?? document.body
  )
}
