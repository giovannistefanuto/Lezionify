import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CourseDefinition } from '../../shared/archive'
import { formatLocalCalendarDate } from '../../shared/calendarDate'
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

const formatMinutes = (seconds: number) => {
  const mins = Math.round(seconds / 60)
  if (mins < 60) return `${Math.max(1, mins)} min`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

export function ExternalStudy({
  open,
  onClose,
  onOpen,
  courses,
  onSessionSaved
}: {
  open: boolean
  onClose: () => void
  onOpen: () => void
  courses: CourseDefinition[]
  onSessionSaved?: () => void
}) {
  const [state, setState] = useState<ExternalStudyState>({
    status: 'idle',
    courseCode: null,
    seconds: 0
  })
  const [course, setCourse] = useState('')
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<'timer' | 'manual'>('timer')
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState<'close' | 'discard' | null>(
    null
  )
  const [manualCourse, setManualCourse] = useState<string>(
    () => courses[0]?.code || 'Generale'
  )
  const [manualMinutes, setManualMinutes] = useState('')
  const [manualDate, setManualDate] = useState(() => formatLocalCalendarDate())
  const [manualStart, setManualStart] = useState('')
  const [manualTimeError, setManualTimeError] = useState<string | null>(null)
  const [manualTimeSuccess, setManualTimeSuccess] = useState<string | null>(null)
  const [isSavingManualTime, setIsSavingManualTime] = useState(false)
  const manualCourseTouchedRef = useRef(false)
  const inFlight = useRef(false)
  const confirmButton = useRef<HTMLButtonElement>(null)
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
    if (confirmation) confirmButton.current?.focus()
  }, [confirmation])

  useEffect(() => {
    if (open) {
      setManualDate(formatLocalCalendarDate())
      setManualTimeError(null)
      setManualTimeSuccess(null)
    }
  }, [open])

  useEffect(() => {
    if (manualCourseTouchedRef.current) return
    const preferred =
      (state.status !== 'idle' ? state.courseCode : course) ||
      courses[0]?.code ||
      'Generale'
    setManualCourse(preferred)
  }, [courses, course, state.status, state.courseCode])

  const handleAddManualTime = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSavingManualTime) return
    const mins = parseInt(manualMinutes, 10)
    if (
      !manualCourse ||
      !manualDate ||
      !Number.isInteger(mins) ||
      mins < 1 ||
      mins > 720
    ) {
      setManualTimeError(
        'Seleziona un corso, una data valida e una durata tra 1 e 720 minuti.'
      )
      setManualTimeSuccess(null)
      return
    }
    if (!window.archive?.addManualStudyTime) {
      setManualTimeError('Il salvataggio del tempo di studio non è disponibile.')
      setManualTimeSuccess(null)
      return
    }
    setIsSavingManualTime(true)
    setManualTimeError(null)
    setManualTimeSuccess(null)
    try {
      await window.archive.addManualStudyTime(
        manualCourse,
        mins,
        manualDate,
        manualStart || undefined
      )
      onSessionSaved?.()
      setManualMinutes('')
      setManualStart('')
      setManualTimeSuccess(
        `Aggiunti ${mins} min per ${manualCourse === 'Generale' ? 'Studio Generale / Altro' : manualCourse} (${manualDate}).`
      )
    } catch (err) {
      console.error('Errore nel salvataggio del tempo di studio:', err)
      setManualTimeError('Salvataggio non riuscito. Riprova.')
    } finally {
      setIsSavingManualTime(false)
    }
  }

  const pollIntervalMs = state.status === 'running' ? 250 : 1000

  useEffect(() => {
    if (!window.archive.getExternalStudy) return
    let active = true
    const refresh = async () => {
      const version = generation.current
      try {
        const next = await window.archive.getExternalStudy()
        if (active && version === generation.current && !inFlight.current) {
          setState(next)
          setError(next.error ?? '')
        }
      } catch {
        if (active)
          setError('Timer non disponibile. Riapri il pannello per riprovare.')
      }
    }
    void refresh()
    const interval = setInterval(() => void refresh(), pollIntervalMs)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [pollIntervalMs, open])

  const command = async (value: ExternalStudyCommand) => {
    if (inFlight.current) return false
    inFlight.current = true
    generation.current++
    setBusy(true)
    setError('')
    try {
      const next = await window.archive.commandExternalStudy(value)
      setState(next)
      setError(next.error ?? '')
      if (
        value.type === 'stop' ||
        value.type === 'discard' ||
        value.type === 'discard-suspend'
      ) {
        onSessionSaved?.()
      }
      return true
    } catch {
      setError('Operazione non salvata. Riprova prima di chiudere l’app.')
      return false
    } finally {
      inFlight.current = false
      setBusy(false)
      generation.current++
    }
  }

  const hasUnsavedTime =
    state.status !== 'idle' || (Boolean(error) && state.seconds > 0)

  const close = () => {
    if (inFlight.current) return
    if (hasUnsavedTime) setConfirmation('close')
    else {
      setError('')
      onClose()
    }
  }

  const finish = async (save: boolean) => {
    if (await command({ type: save ? 'stop' : 'discard' })) {
      setConfirmation(null)
      onClose()
    }
  }

  useUpdateSave(async () => {
    if (state.status === 'running') {
      setState(await window.archive.commandExternalStudy({ type: 'pause' }))
    }
  })

  const validCourse = courses.some((c) => c.code === course) ? course : ''
  const selected =
    state.status !== 'idle' ? state.courseCode || '' : validCourse
  const name = courses.find((c) => c.code === selected)?.name || selected
  const pauseNotice =
    state.status !== 'paused'
      ? ''
      : state.recovered || state.pauseReason === 'recovered'
        ? 'Timer recuperato in pausa: il tempo trascorso con l’app chiusa non è stato contato.'
        : state.pauseReason === 'system'
          ? 'Timer messo in pausa automaticamente (PC sospeso o schermo bloccato).'
          : state.pauseReason === 'suspend-cap'
            ? 'Timer messo in pausa al limite di sicurezza (6 ore) dopo una sospensione prolungata.'
            : state.pauseReason === 'stall'
              ? 'Timer messo in pausa automaticamente dopo un’interruzione prolungata del sistema.'
              : ''

  const controls = (
    <div className="external-study-actions">
      {state.status === 'idle' ? (
        <button
          type="button"
          className="session-primary"
          disabled={busy || !validCourse}
          onClick={() =>
            void command({ type: 'start', courseCode: validCourse })
          }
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
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setConfirmation('discard')
              onOpen()
            }}
          >
            Annulla / elimina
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
            event.stopPropagation()
            if (confirmation && !busy) setConfirmation(null)
            else close()
          }}
          className="external-study-focus"
          aria-label="Studio su tablet o libro"
        >
          <header>
            <span>STUDIO OFFLINE · TABLET / LIBRO</span>
            <div className="external-study-window-actions">
              <button type="button" onClick={() => window.dispatchEvent(new Event('open-dictionary'))}>Traduttore</button>
              <button
                type="button"
                className="external-study-reduce"
                disabled={busy || Boolean(confirmation)}
                onClick={onClose}
              >
                ↘ Riduci e continua
              </button>
              <button
                type="button"
                aria-label="Chiudi studio su tablet o libro"
                disabled={busy}
                onClick={close}
              >
                ×
              </button>
            </div>
          </header>
          <nav className="external-study-tabs" aria-label="Attività offline">
            <button type="button" aria-pressed={view === 'timer'} onClick={() => setView('timer')}>Timer</button>
            <button type="button" aria-pressed={view === 'manual'} disabled={Boolean(confirmation)} onClick={() => setView('manual')}>Aggiungi minuti</button>
          </nav>
          <div className="external-study-body">
          <div className="external-study-center" hidden={view !== 'timer' && !confirmation}>
            <p>{name || 'Il tuo prossimo blocco di studio'}</p>
            <output
              className="external-study-clock"
              aria-label="Tempo di studio esterno"
            >
              {clock(state.status === 'idle' ? 0 : state.seconds)}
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
                  value={validCourse}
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
            {confirmation ? (
              <section
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="external-study-confirm-title"
                className="external-study-confirm"
              >
                <h2 id="external-study-confirm-title">
                  {confirmation === 'close'
                    ? 'Vuoi salvare il tempo prima di uscire?'
                    : 'Eliminare il tempo di questa sessione?'}
                </h2>
                <p>
                  {confirmation === 'close'
                    ? 'Sì salva il tempo e chiude. No elimina il tempo di questa sessione e chiude.'
                    : 'Il tempo di questa sessione verrà rimosso dallo storico. Le sessioni precedenti restano salvate.'}
                </p>
                <div className="external-study-actions">
                  <button
                    ref={confirmButton}
                    type="button"
                    disabled={busy}
                    onClick={() => void finish(confirmation === 'close')}
                  >
                    {confirmation === 'close'
                      ? 'Sì, salva ed esci'
                      : 'Elimina tempo ed esci'}
                  </button>
                  {confirmation === 'close' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void finish(false)}
                    >
                      No, elimina ed esci
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmation(null)}
                  >
                    Continua studio
                  </button>
                </div>
              </section>
            ) : (
              controls
            )}
            {state.suspendNotice && !confirmation && (
              <section
                className="external-study-suspend-notice"
                role="status"
                aria-live="polite"
              >
                <p>
                  {state.suspendNotice.capped
                    ? `Sospensione prolungata: aggiunte ${formatMinutes(state.suspendNotice.addedSeconds)} (limite 6 ore). Vuoi confermare questo tempo?`
                    : `PC sospeso o bloccato per ${formatMinutes(state.suspendNotice.addedSeconds)}: aggiunti al timer.`}
                </p>
                <div className="external-study-actions">
                  <button
                    type="button"
                    className="session-primary"
                    disabled={busy}
                    onClick={() => void command({ type: 'confirm-suspend' })}
                  >
                    Conferma
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void command({ type: 'discard-suspend' })}
                  >
                    Scarta tempo in sospensione
                  </button>
                </div>
              </section>
            )}
            <small>
              Il tempo continua anche mentre usi il PC o lo metti in sospensione
              (limite di sicurezza 6 ore, con conferma al risveglio). Salvataggio
              nello storico del corso come studio dichiarato.
            </small>
            {pauseNotice && <p role="status">{pauseNotice}</p>}
            {error && <p role="alert">{error}</p>}
          </div>
            {!confirmation && (
              <section
                className="external-study-manual-card"
                hidden={view !== 'manual'}
                aria-labelledby="external-study-manual-title"
              >
                <h2 id="external-study-manual-title">
                  Aggiungi minuti di studio offline
                </h2>
                <p className="external-study-manual-subtitle">
                  Registra il tempo dedicato allo studio cartaceo, libri o
                  esercizi svolti offline.
                </p>
                <form
                  onSubmit={(event) => void handleAddManualTime(event)}
                  className="manual-study-form external-study-manual-form"
                >
                  <label className="input-label">
                    Materia / Corso:
                    <select
                      className="select-input"
                      aria-label="Materia / Corso per aggiunta minuti"
                      value={manualCourse}
                      onChange={(e) => {
                        manualCourseTouchedRef.current = true
                        setManualCourse(e.target.value)
                      }}
                    >
                      {courses.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name ? `${c.code} · ${c.name}` : c.code}
                        </option>
                      ))}
                      <option value="Generale">Studio Generale / Altro</option>
                    </select>
                  </label>

                  <div className="external-study-manual-grid">
                    <label className="input-label">
                      Durata (in minuti):
                      <input
                        type="number"
                        min="1"
                        max="720"
                        className="text-input"
                        value={manualMinutes}
                        onChange={(e) => setManualMinutes(e.target.value)}
                        placeholder="Es. 60"
                        required
                      />
                    </label>

                    <label className="input-label">
                      Data dello studio:
                      <input
                        type="date"
                        className="text-input"
                        value={manualDate}
                        onChange={(e) => setManualDate(e.target.value)}
                        required
                      />
                    </label>
                  </div>

                  <label className="input-label">
                    Orario di inizio (facoltativo):
                    <input
                      type="time"
                      className="text-input"
                      value={manualStart}
                      onChange={(e) => setManualStart(e.target.value)}
                    />
                    <span className="external-study-manual-hint">
                      Se lo lasci vuoto, registriamo solo il giorno. L’orario
                      compilato resta dichiarato da te.
                    </span>
                  </label>

                  {manualTimeError && <p role="alert">{manualTimeError}</p>}
                  {manualTimeSuccess && (
                    <p
                      className="external-study-manual-success"
                      role="status"
                      aria-live="polite"
                    >
                      {manualTimeSuccess}
                    </p>
                  )}

                  <div className="external-study-manual-actions">
                    <button
                      type="submit"
                      className="session-primary"
                      disabled={isSavingManualTime}
                    >
                      {isSavingManualTime ? 'Salvataggio…' : 'Salva Sessione'}
                    </button>
                  </div>
                </form>
              </section>
            )}
          </div>
        </dialog>
      ) : hasUnsavedTime ? (
        <aside
          className="external-study-mini"
          aria-label="Timer studio esterno"
        >
          <button type="button" onClick={onOpen}>
            {name} · {clock(state.seconds)} ·{' '}
            {state.status === 'running'
              ? 'In corso'
              : state.status === 'paused'
                ? 'In pausa'
                : 'Fermo'}
            {state.suspendNotice ? ' · Conferma sospensione' : ''}
          </button>
          {controls}
          {error && <span role="alert">{error}</span>}
        </aside>
      ) : null}
    </div>
  )
}
