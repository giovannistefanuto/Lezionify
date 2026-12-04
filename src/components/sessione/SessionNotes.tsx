import { useState } from 'react'
import { useQuickCapture } from '../../hooks/useQuickCapture'
import '../memo.css'

export function SessionNotes() {
  const capture = useQuickCapture('session')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const group = capture.groups.find(item => item.id === capture.selectedGroupId)
  return <details className="session-notes">
    <summary>Appunti di sessione</summary>
    <p>Note personali della Sessione, salvate automaticamente e indipendenti da Memo.</p>
    {!capture.isLoaded ? <p role="status">{capture.error || 'Caricamento appunti…'}</p> : <>
      <div className="session-notes-tabs" role="group" aria-label="Schede degli appunti">
        <button type="button" aria-pressed={!group} onClick={() => capture.selectGroup('')}>Generali</button>
        {capture.groups.map(item => <button type="button" key={item.id} aria-pressed={group?.id === item.id} onClick={() => capture.selectGroup(item.id)}>{item.name}</button>)}
      </div>
      <form onSubmit={event => { event.preventDefault(); const failure = capture.saveGroup(null, name, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(letter => !capture.groups.some(item => item.shortcut === letter)) ?? ''); setError(failure ?? ''); if (!failure) setName('') }}>
        <label>Nuova scheda<input value={name} maxLength={80} onChange={event => setName(event.target.value)} /></label>
        <button type="submit" disabled={!name.trim()}>Aggiungi</button>
      </form>
      <div className="postit-card postit-notes"><div className="postit-header"><span className="postit-title">{group?.name ?? 'Generali'}</span></div>
        <textarea className="postit-textarea" aria-label="Appunti di sessione" placeholder="Appelli, dubbi e cose da ricordare…" maxLength={1000000} value={group?.notes ?? capture.notes} onChange={event => capture.updateNotes(event.target.value, group?.id ?? '')} />
      </div>
      {group && <button type="button" onClick={() => capture.deleteGroup(group.id)}>Archivia scheda in Generali</button>}
      {(capture.error || error) && <p role="alert">{capture.error || error}<button type="button" onClick={() => void capture.retrySave()}>Riprova salvataggio</button></p>}
    </>}
  </details>
}
