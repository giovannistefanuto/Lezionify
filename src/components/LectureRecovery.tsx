import { useEffect, useRef, useState } from 'react'
import type { Lecture } from '../../shared/archive'
import './lectureRecovery.css'

export function LectureRecovery({ lecture, disabled, translating, onTranslate, onUpdated }: {
  lecture: Lecture; disabled: boolean; translating: boolean; onTranslate?: () => void; onUpdated?: (markdown: string) => void
}) {
  const [recovery, setRecovery] = useState<Awaited<ReturnType<typeof window.archive.getTranslationRecovery>>>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    let active = true
    setRecovery(undefined)
    if (window.archive.getTranslationRecovery) void window.archive.getTranslationRecovery(lecture.id).then(value => { if (active) setRecovery(value) }).catch(() => { if (active) setError('Impossibile leggere il recupero ENG. Riapri la lezione per riprovare.') })
    return () => { active = false }
  }, [lecture.id, translating])
  const retryNotes = async () => {
    setBusy(true); setError('')
    try {
      const result = await window.archive.retryExamNotes(lecture.id)
      if (!result.success) setError(result.error || 'Estrazione non riuscita. Riprova.')
      else if (mounted.current && result.markdown !== undefined) onUpdated?.(result.markdown)
    } catch { setError('Estrazione non riuscita. Riprova.') }
    finally { setBusy(false) }
  }
  const needsEnglish = !lecture.markdownEnFileName || lecture.markdownEnNeedsUpdate
  if (!lecture.markdownFileName) return null
  return <aside className="lecture-recovery" aria-label="Controllo e recupero dispensa">
    {lecture.examNotesStatus === 'failed' && <div role="status"><strong>Dispensa pronta · note d’esame da verificare</strong><p>L’estrazione non è riuscita: questo non significa che la trascrizione non contenga indicazioni d’esame.</p><button type="button" disabled={disabled || busy || translating} onClick={() => void retryNotes()}>{busy ? 'Estrazione in corso…' : 'Riprova solo note d’esame con Gemini'}</button></div>}
    {lecture.examNotesStatus === 'absent' && <small>Note d’esame: nessuna indicazione rilevata dal modello nella trascrizione.</small>}
    {needsEnglish && <div className="lecture-recovery-english">
      <span>{lecture.markdownEnNeedsUpdate ? 'ENG da aggiornare' : 'ENG mancante'}{recovery?.total ? ` · ${recovery.completed}/${recovery.total} sezioni recuperabili` : ''}</span>
      <button type="button" disabled={disabled || busy || translating || !onTranslate} onClick={onTranslate}>{translating ? 'Traduzione in corso…' : recovery?.completed && !recovery.stale ? 'Riprendi le parti ENG mancanti con Gemini' : lecture.markdownEnNeedsUpdate ? 'Aggiorna ENG con Gemini' : 'Completa ENG con Gemini'}</button>
      {recovery?.error && <small role="status">Ultimo blocco: {recovery.error}</small>}
      <details><summary>Dettagli recupero ENG</summary><small>{recovery?.stale ? 'La dispensa ITA è cambiata: le vecchie sezioni ENG non verranno riutilizzate.' : 'Riusa soltanto le sezioni validate della fonte corrente.'} ITA e l’eventuale ENG precedente restano disponibili durante il tentativo.</small></details>
    </div>}
    {error && <p role="alert">{error}</p>}
  </aside>
}
