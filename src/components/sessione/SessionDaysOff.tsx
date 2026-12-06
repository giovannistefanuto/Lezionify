import { useState } from 'react'
import type { ExamSessionDraft } from '../../../shared/sessione'
import { sessionId } from './editSessionDraft'

export function SessionDaysOff({
  draft,
  today,
  busy,
  onSave
}: {
  draft: ExamSessionDraft
  today: string
  busy: boolean
  onSave: (draft: ExamSessionDraft) => Promise<boolean>
}) {
  const [start, setStart] = useState(today)
  const [end, setEnd] = useState(today)
  const [label, setLabel] = useState('')
  return (
    <div className="session-form">
      <p>
        Questi giorni restano nel calendario ma non contano come giorni utili di
        studio. Gli appelli mantengono le date reali.
      </p>
      <form
        className="session-form"
        onSubmit={(event) => {
          event.preventDefault()
          void onSave({
            ...draft,
            unavailable: [
              ...draft.unavailable,
              {
                id: sessionId(),
                start,
                end,
                label: label.trim() || undefined,
                blocking: false,
                excludeStudy: true
              }
            ]
          }).then((saved) => {
            if (saved) setLabel('')
          })
        }}
      >
        <fieldset disabled={busy || draft.unavailable.length >= 200}>
          <legend>Giorno o intervallo</legend>
          <label>
            Dal{' '}
            <input
              required
              type="date"
              value={start}
              onChange={(event) => {
                setStart(event.target.value)
                if (end < event.target.value) setEnd(event.target.value)
              }}
            />
          </label>
          <label>
            Al{' '}
            <input
              required
              type="date"
              min={start}
              value={end}
              onChange={(event) => setEnd(event.target.value)}
            />
          </label>
          <label>
            Nome{' '}
            <input
              maxLength={150}
              placeholder="Viaggio, riposo…"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
          <button className="session-primary">Aggiungi giorno libero</button>
        </fieldset>
      </form>
      <ul className="session-days-off-list">
        {draft.unavailable
          .filter((block) => block.excludeStudy)
          .map((block) => (
            <li key={block.id}>
              <span>
                {block.label || 'Giorno libero'} · {block.start}
                {block.end !== block.start ? ` — ${block.end}` : ''}
              </span>
              <button
                type="button"
                disabled={busy}
                aria-label={`Rimuovi ${block.label || 'giorno libero'}`}
                onClick={() =>
                  void onSave({
                    ...draft,
                    unavailable: draft.unavailable.filter(
                      (item) => item.id !== block.id
                    )
                  })
                }
              >
                Rimuovi
              </button>
            </li>
          ))}
      </ul>
    </div>
  )
}
