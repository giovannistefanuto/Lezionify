import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  RepetitionDocument,
  RepetitionState
} from '../../shared/repetition'
import type { CourseDefinition, Lecture } from '../../shared/archive'
import { MarkdownViewer } from './MarkdownViewer'
import { useModalFocus } from '../hooks/useModalFocus'
import '../repetition.css'

export function RepetitionWindow({
  autoStart = false,
  onClose
}: {
  autoStart?: boolean
  onClose: () => void
}) {
  const dialog = useRef<HTMLDivElement>(null)
  const started = useRef(false)
  const mounted = useRef(true)
  const [state, setState] = useState<RepetitionState | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [document, setDocument] = useState<RepetitionDocument | null>(null)
  const [courses, setCourses] = useState<CourseDefinition[]>([])
  const [course, setCourse] = useState('')
  const [referenceLectures, setReferenceLectures] = useState<Lecture[]>([])
  const [referenceLecture, setReferenceLecture] = useState('')
  const [referenceLanguage, setReferenceLanguage] = useState<'it' | 'en'>('it')
  const [studySaved, setStudySaved] = useState(false)
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)
  const [answer, setAnswer] = useState('')
  const [replying, setReplying] = useState(false)
  const [tab, setTab] = useState<'assessment' | 'transcript' | 'reference'>(
    'assessment'
  )
  useModalFocus(dialog, true)
  useEffect(() => {
    let alive = true
    if (window.archive.listLectures) void window.archive.listLectures().then(values => { if (alive) setReferenceLectures(values.filter(lecture => lecture.markdownFileName || lecture.markdownEnFileName)) }).catch(() => {})
    void window.archive.getCourses().then(value => { if (alive) setCourses(value) }).catch(() => {})
    return () => { alive = false }
  }, [])
  const refresh = useCallback(async () => {
    const next = await window.archive.repetitionState()
    if (mounted.current) setState(next)
    return next
  }, [])
  const launch = useCallback(async () => {
    setWorking(true)
    setError('')
    try {
      const current = await refresh()
      if (
        !current.referenceName &&
        !(await window.archive.selectRepetitionReference())
      )
        return
      const id = await window.archive.startRepetition()
      if (mounted.current) {
        setSelected(id)
        setTab('assessment')
      }
      await refresh()
    } catch (err) {
      if (mounted.current)
        setError(err instanceof Error ? err.message : 'Avvio non riuscito.')
    } finally {
      if (mounted.current) setWorking(false)
    }
  }, [refresh])
  useEffect(() => {
    mounted.current = true
    void refresh().catch(() => {
      if (mounted.current) setError('Archivio RIPETERE non disponibile.')
    })
    if (autoStart && !started.current) {
      started.current = true
      void launch()
    }
    let refreshing = false
    const timer = setInterval(() => {
      if (refreshing) return
      refreshing = true
      void refresh()
        .catch(() => {
          if (mounted.current) setError('Aggiornamento non riuscito.')
        })
        .finally(() => {
          refreshing = false
        })
    }, 1500)
    return () => {
      mounted.current = false
      clearInterval(timer)
    }
  }, [autoStart, launch, refresh])
  const id = selected ?? state?.activeId ?? state?.sessions[0]?.id
  const selectedStatus = state?.sessions.find((item) => item.id === id)?.status
  useEffect(() => {
    let alive = true
    setDocument(null)
    if (id)
      void window.archive
        .readRepetition(id)
        .then((value) => {
          if (alive) setDocument(value)
        })
        .catch(() => {
          if (alive) setError('Materiali della sessione non disponibili.')
        })
    return () => {
      alive = false
    }
  }, [id, selectedStatus])
  useEffect(() => { setAnswer(''); setStudySaved(false) }, [id])
  const creditReading = useCallback(async () => {
    if (studySaved || !id || !document?.session.studyEligible || document.session.status !== 'completed' || tab !== 'assessment') return
    try {
      await window.archive.creditRepetitionReading(id, course || null)
      setStudySaved(true)
    } catch { setError('Tempo di studio non salvato. Riprova con Registra tempo di studio.') }
  }, [id, document?.session.status, document?.session.studyEligible, tab, course, studySaved])

  const reply = async () => {
    if (!id || replying || !answer.trim()) return
    setReplying(true)
    setError('')
    try {
      const conversation = await window.archive.answerRepetition(id, answer)
      setDocument(previous => previous ? { ...previous, conversation } : previous)
      setAnswer('')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Verifica non riuscita; risposta conservata.')
    } finally { setReplying(false) }
  }
  const active = state?.sessions.find((item) => item.id === state.activeId)
  const session = state?.sessions.find((item) => item.id === id)
  const busy = working || !!state?.busy
  const changeReference = async () => {
    setError('')
    setWorking(true)
    try {
      await window.archive.selectRepetitionReference()
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Selezione non riuscita.')
    } finally {
      setWorking(false)
    }
  }
  const stop = async () => {
    setWorking(true)
    try {
      await window.archive.stopRepetition()
      await refresh()
    } catch {
      setError('Impossibile sospendere la sessione.')
    } finally {
      setWorking(false)
    }
  }
  const resume = async () => {
    if (!id) return
    setWorking(true)
    setError('')
    try {
      setSelected(await window.archive.resumeRepetition(id))
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ripresa non riuscita.')
    } finally {
      setWorking(false)
    }
  }
  return (
    <div className="modal-overlay repetition-overlay">
      <div
        ref={dialog} data-menu-workspace
        className="modal-content repetition-window"
        role="dialog"
        aria-modal="true"
        aria-labelledby="repetition-title"
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose()
        }}
      >
        <header className="repetition-header">
          <div>
            <span className="repetition-eyebrow">
              IL TUO STUDIO A VOCE ALTA
            </span>
            <h2 id="repetition-title">Ripasso</h2>
          </div>
          <button
            className="secondary-button"
            onClick={onClose}
            aria-label="Chiudi RIPETERE"
          >
            Chiudi
          </button>
        </header>
        <div className="repetition-reference">
          <div>
            <strong>Appunti di riferimento</strong>
            <span>
              {state?.referenceName || 'Scegli un file Markdown o TXT'}
            </span>
          </div>
          <button
            className="secondary-button"
            disabled={busy || replying}
            onClick={() => void changeReference()}
          >
            Cambia appunti
          </button>
          <button
            className="primary-button"
            disabled={busy || replying}
            onClick={() => void launch()}
          >
            Elabora ultimo audio
          </button>
        </div>
        <div className="repetition-reference">
          <label>Dispensa dell’archivio <select value={referenceLecture} disabled={busy || replying} onChange={event => setReferenceLecture(event.target.value)}>
            <option value="">Scegli una lezione</option>
            {referenceLectures.map(lecture => <option key={lecture.id} value={lecture.id}>{lecture.courseCode ?? 'Senza corso'} · {lecture.title || lecture.sourceAudioFileName}</option>)}
          </select></label>
          <label>Lingua <select value={referenceLanguage} disabled={busy} onChange={event => setReferenceLanguage(event.target.value as 'it' | 'en')}><option value="it">Italiano</option><option value="en">Inglese</option></select></label>
          <button type="button" className="secondary-button" disabled={!referenceLecture || busy || replying} onClick={() => { setWorking(true); setError(''); void window.archive.selectRepetitionReference(referenceLecture, referenceLanguage).then(async saved => { if (saved) { setCourse(referenceLectures.find(lecture => lecture.id === referenceLecture)?.courseCode ?? ''); await refresh() } }).catch(() => setError('Dispensa non disponibile nella lingua scelta.')).finally(() => setWorking(false)) }}>Usa dispensa</button>
        </div>
        <label>Corso per il tempo di studio
          <select value={course} disabled={studySaved} onChange={event => setCourse(event.target.value)}>
            <option value="">Senza corso</option>
            {courses.map(item => <option key={item.code} value={item.code}>{item.name || item.code}</option>)}
          </select>
        </label>
        <p>La durata del nuovo audio conta come studio. Scegli il corso e premi «Registra tempo di studio» per aggiungere 15 minuti stimati di lettura, una sola volta. Senza corso richiede conferma. Puoi rettificare il tempo dalla Dashboard.</p>
        {document?.session.studyEligible && document.session.status === 'completed' && !studySaved && <button className="secondary-button" onClick={() => { if (course || window.confirm('Registrare il tempo senza associarlo a un corso?')) void creditReading() }}>Registra tempo di studio</button>}
        {error && (
          <p role="alert" className="repetition-error">
            {error}
          </p>
        )}
        {state?.busy && active && (
          <div className="repetition-progress" role="status">
            <strong>{active.audioName}</strong>
            <span>{active.message}</span>
            <progress
              value={active.percent}
              max={100}
              aria-label="Avanzamento RIPETERE"
            />
            <button
              className="secondary-button"
              disabled={working}
              onClick={() => void stop()}
            >
              Sospendi
            </button>
          </div>
        )}
        {working && <p role="status">Preparazione…</p>}
        <div className="repetition-layout">
          <nav
            className="repetition-history"
            aria-label="Sessioni di ripetizione"
          >
            <h3>Sessioni salvate</h3>
            {state?.sessions.length === 0 && (
              <p>Le tue ripetizioni compariranno qui.</p>
            )}
            {state?.sessions.map((item) => (
              <button
                key={item.id}
                className={`repetition-session ${id === item.id ? 'is-selected' : ''}`}
                aria-current={id === item.id ? 'true' : undefined}
                onClick={() => {
                  if (replying) return
                  setSelected(item.id)
                  setTab('assessment')
                }}
              >
                <strong>{item.audioName}</strong>
                <span>{new Date(item.createdAt).toLocaleString('it-IT')}</span>
                <span>
                  {
                    {
                      completed: 'Completata',
                      paused: 'Sospesa',
                      failed: 'Da riprendere',
                      transcribing: 'Trascrizione',
                      evaluating: 'Valutazione'
                    }[item.status]
                  }
                </span>
              </button>
            ))}
          </nav>
          <section
            className="repetition-detail"
            aria-label="Materiali della sessione"
          >
            {session && (
              <>
                <h3>{session.audioName}</h3>
                <p className="repetition-source">
                  Confronto con {session.referenceName}
                </p>
                {['paused', 'failed'].includes(session.status) && (
                  <button
                    className="primary-button"
                    disabled={busy || replying}
                    onClick={() => void resume()}
                  >
                    Riprendi sessione
                  </button>
                )}
                <audio
                  key={session.id}
                  controls
                  preload="none"
                  src={`media://repetition/${session.id}`}
                  aria-label="Audio originale della ripetizione"
                />
                <div
                  className="repetition-tabs"
                  role="group"
                  aria-label="Materiale da leggere"
                >
                  {(
                    [
                      ['assessment', 'Valutazione'],
                      ['transcript', 'Trascrizione'],
                      ['reference', 'Appunti usati']
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      aria-pressed={tab === value}
                      className="secondary-button"
                      onClick={() => setTab(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {tab === 'assessment' ? (
                  document?.assessment ? (
                    <>
                      <MarkdownViewer content={document.assessment} />
                      {session.status === 'completed' && <section aria-label="Verifica della comprensione">
                        <h3>Metti alla prova il ragionamento</h3>
                        <p>Rispondi agli esercizi o spiega il passaggio che ti lascia dubbi. Inviando condividi con Gemini risposta, valutazione e appunti della sessione.</p>
                        {document.conversation?.map((message, index) => <article key={index}>
                          <strong>{message.role === 'user' ? 'La tua risposta' : 'Tutor'}</strong>
                          <MarkdownViewer content={message.text} />
                        </article>)}
                        <form onSubmit={event => { event.preventDefault(); void reply() }}>
                          <label>Risposta agli esercizi<textarea value={answer} maxLength={20000} disabled={replying} onChange={event => setAnswer(event.target.value)} /></label>
                          <button className="primary-button" disabled={replying || !answer.trim()}>{replying ? 'Verifica in corso…' : 'Verifica con Gemini'}</button>
                        </form>
                      </section>}
                    </>
                  ) : (
                    <p>{session.message}</p>
                  )
                ) : tab === 'transcript' ? (
                  <pre className="repetition-transcript">
                    {document?.transcript ||
                      'La trascrizione sarà disponibile al termine della prima fase.'}
                  </pre>
                ) : (
                  document && <MarkdownViewer content={document.reference} />
                )}
              </>
            )}
            {!session && (
              <div className="repetition-empty">
                <h3>Ritrova il filo del tuo ragionamento</h3>
                <p>
                  Leggi, prova a spiegare e correggiti a voce alta. La
                  valutazione distingue ciò che hai capito, le difficoltà
                  superate e i punti da rivedere.
                </p>
              </div>
            )}
          </section>
        </div>
        <footer className="repetition-footer">
          Audio, trascrizione e risultati sono salvati localmente. Chiudere
          questa finestra lascia proseguire il lavoro.
        </footer>
      </div>
    </div>
  )
}
