import { useRestartDraft } from '../../hooks/useRestartDraft'
import { type FormEvent } from 'react'
import type { ExamSessionDraft } from '../../../shared/sessione'
import { sessionId } from './editSessionDraft'

export function SessionSettingsForm({ initial, onSave, busy }: {
  initial: ExamSessionDraft
  onSave: (draft: ExamSessionDraft) => Promise<boolean>
  busy: boolean
}) {
  const [draft, set, clearDraft] = useRestartDraft('lezionify:session-settings:' + initial.id, initial)
  const save = (event: FormEvent) => {
    event.preventDefault()
    void onSave(draft).then(saved => { if (saved) clearDraft() })
  }
  return <form className="session-form" onSubmit={save}>
    <fieldset disabled={busy}>
      <legend>Dati della sessione</legend>
      <label>Nome <input required maxLength={100} value={draft.name} onChange={event => set({ ...draft, name: event.target.value })} /></label>
      <label>Inizio <input required type="date" value={draft.start} onChange={event => set({ ...draft, start: event.target.value })} /></label>
      <label>Fine <input required type="date" min={draft.start} value={draft.end} onChange={event => set({ ...draft, end: event.target.value })} /></label>
      <details className="session-optional-details" open={draft.unavailable.length > 0}>
        <summary>Indisponibilità ({draft.unavailable.length})</summary>
        <fieldset><legend>Indisponibilità</legend>
          {draft.unavailable.map(block => <div className="session-actions" key={block.id}>
            <label>Dal <input type="date" required value={block.start} onChange={event =>
              set({ ...draft, unavailable: draft.unavailable.map(row => row.id === block.id ? { ...row, start: event.target.value } : row) })} /></label>
            <label>Al <input type="date" required min={block.start} value={block.end} onChange={event =>
              set({ ...draft, unavailable: draft.unavailable.map(row => row.id === block.id ? { ...row, end: event.target.value } : row) })} /></label>
            <label>Nome <input maxLength={150} value={block.label || ''} onChange={event => set({ ...draft, unavailable: draft.unavailable.map(row => row.id === block.id ? { ...row, label: event.target.value || undefined } : row) })} /></label>
            <label><input type="checkbox" checked={block.excludeStudy ?? false} onChange={event => set({ ...draft, unavailable: draft.unavailable.map(row => row.id === block.id ? { ...row, excludeStudy: event.target.checked } : row) })} /> Esclude giorni di studio</label>
            <label><input type="checkbox" checked={block.blocking} onChange={event =>
              set({ ...draft, unavailable: draft.unavailable.map(row => row.id === block.id ? { ...row, blocking: event.target.checked } : row) })} /> Impedisce esami</label>
            <button type="button" onClick={() => set({ ...draft, unavailable: draft.unavailable.filter(row => row.id !== block.id) })}>Rimuovi</button>
          </div>)}
          <button type="button" onClick={() => set({ ...draft, unavailable: [...draft.unavailable,
            { id: sessionId(), start: draft.start, end: draft.start, blocking: true }] })}>Aggiungi indisponibilità</button>
        </fieldset>
      </details>
      <button className="session-primary">Salva sessione</button>
    </fieldset>
  </form>
}
