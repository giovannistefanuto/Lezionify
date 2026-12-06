import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CourseDefinition } from '../../shared/archive'
import type {
  ExternalStudyCommand,
  ExternalStudyState
} from '../../shared/externalStudy'
import { useUpdateSave } from '../hooks/useUpdateSave'
import './externalStudy.css'
const clock = (seconds: number) =>
  [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')

export function ExternalStudy({
  open,
  onClose,
  onOpen,
  courses
}: {
  open: boolean
  onClose: () => void
  onOpen: () => void
  courses: CourseDefinition[]
}) {
  const [state, setState] = useState<ExternalStudyState>({
    status: 'idle',
    courseCode: null,
    seconds: 0
  })
  const [course, setCourse] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const generation = useRef(0)
  const panel = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = panel.current,
      previous = document.activeElement
    if (open) dialog?.showModal()
    return () => {
      dialog?.close()
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true })
    }
  }, [open])
  useEffect(() => {
    if (!window.archive.getExternalStudy) return
    let active = true
    const refresh = async () => {
      const version = generation.current
      try {
        const next = await window.archive.getExternalStudy()
        if (active && version === generation.current) {
          setState(next)
          if (next.error) setError(next.error)
        }
      } catch {
        if (active)
          setError('Timer non disponibile. Riapri il pannello per riprovare.')
      }
    }
    void refresh()
    const interval = setInterval(() => void refresh(), 1000)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [])
  const command = async (value: ExternalStudyCommand) => {
    if (busy) return
    generation.current++
    setBusy(true)
    setError('')
    try {
      setState(await window.archive.commandExternalStudy(value))
    } catch {
      setError('Operazione non salvata. Riprova prima di chiudere l’app.')
    } finally {
      setBusy(false)
      generation.current++
    }
  }
  useUpdateSave(async () => {
    if (state.status === 'running') {
      setState(await window.archive.commandExternalStudy({ type: 'pause' }))
    }
  })
  const selected = state.courseCode || course
  const name = courses.find((c) => c.code === selected)?.name || selected
  const controls = (
    <div className="external-study-actions">
      {state.status === 'idle' ? (
        <button
          type="button"
          className="session-primary"
          disabled={busy || !course}
          onClick={() => void command({ type: 'start', courseCode: course })}
        >
          Inizia studio
        </button>
      ) : (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void command({
                type: state.status === 'running' ? 'pause' : 'resume'
              })
            }
          >
            {state.status === 'running' ? 'Pausa' : 'Riprendi'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void command({ type: 'stop' })}
          >
            Termina e salva
          </button>
        </>
      )}
    </div>
  )
  return (
    <div
      data-external-study-running={state.status === 'running' ? '' : undefined}
    >
      {open ? (
        <dialog
          ref={panel}
          onCancel={(event) => {
            event.preventDefault()
            onClose()
          }}
          className="external-study-focus"
          aria-label="Studio su tablet o libro"
        >
          <header>
            <span>STUDIO SU TABLET / LIBRO</span>
            <button type="button" onClick={onClose}>
              Riduci
            </button>
          </header>
          <div className="external-study-center">
            <p>{name || 'Il tuo prossimo blocco di studio'}</p>
            <output
              className="external-study-clock"
              aria-label="Tempo di studio esterno"
            >
              {clock(state.seconds)}
            </output>
            <p>
              {state.status === 'running'
                ? 'Studio in corso'
                : state.status === 'paused'
                  ? 'In pausa'
                  : 'Pronto a iniziare'}
            </p>
            {state.status === 'idle' && (
              <label>
                Corso{' '}
                <select
                  aria-label="Corso dello studio esterno"
                  value={course}
                  onChange={(event) => setCourse(event.target.value)}
                >
                  <option value="">Scegli un corso</option>
                  {courses.map((c) => (
                    <option value={c.code} key={c.code}>
                      {c.name || c.code}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {controls}
            <small>
              Il tempo continua anche mentre usi il PC. Pausa e stop sono
              manuali; sospensione e blocco del PC mettono in pausa. Salvataggio
              nello storico del corso come studio dichiarato.
            </small>
            {state.recovered && (
              <p role="status">
                Timer recuperato in pausa: il tempo trascorso con l’app chiusa
                non è stato contato.
              </p>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </dialog>
      ) : state.status !== 'idle' || error ? (
        <aside
          className="external-study-mini"
          aria-label="Timer studio esterno"
        >
          <button type="button" onClick={onOpen}>
            {name} · {clock(state.seconds)} ·{' '}
            {state.status === 'running' ? 'In corso' : 'In pausa'}
          </button>
          {controls}
          {error && <span role="alert">{error}</span>}
        </aside>
      ) : null}
    </div>
  )
}
