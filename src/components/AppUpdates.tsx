import { createContext, lazy, Suspense, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { AppUpdateState } from '../../shared/appUpdate'
import { useModalFocus } from '../hooks/useModalFocus'
import { prepareUpdateRestart, resetUpdateRestart } from '../utils/updatePreparation'
import { clearUpdateSnooze, isUpdateSnoozedToday, snoozeUpdateForToday } from '../utils/updateSnooze'
import './appUpdates.css'

const UpdateNotes = lazy(() => import('react-markdown'))

interface UpdateContextValue {
  state: AppUpdateState | null
  open: () => void
  download: () => void
  install: () => Promise<void>
  busy: boolean
  error: string
  snoozedToday: boolean
  snoozeToday: () => void
}

const UpdateContext = createContext<UpdateContextValue>({
  state: null,
  open: () => {},
  download: () => {},
  install: async () => {},
  busy: false,
  error: '',
  snoozedToday: false,
  snoozeToday: () => {}
})
export const useAppUpdates = () => useContext(UpdateContext)

export function AppUpdates({ children }: { children: ReactNode; canRestart?: boolean }) {
  const [state, setState] = useState<AppUpdateState | null>(null)
  const [open, setOpen] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [error, setError] = useState('')
  const [snoozedToday, setSnoozedToday] = useState(() => isUpdateSnoozedToday())
  const dismissed = useRef<string | undefined>(undefined)
  const panel = useRef<HTMLDialogElement>(null)
  const hasState = state !== null
  useModalFocus(panel, open)
  useLayoutEffect(() => {
    const dialog = panel.current
    if (!open || !dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [open, hasState])
  useEffect(() => {
    const api = window.appUpdate
    if (!api) return
    let live = true
    let received = false
    const unsubscribe = api.onState(next => {
      received = true
      if (live) {
        if (next.phase !== 'installing') resetUpdateRestart()
        setState(next)
        setSnoozedToday(isUpdateSnoozedToday())
      }
    })
    void api.getState().then(next => { if (live && !received) setState(next) }).catch(() => {})
    return () => { live = false; unsubscribe() }
  }, [])
  useEffect(() => {
    // Only auto-open the modal for post-install release notes; available updates use the quiet Home banner.
    if (!state?.installedNotes) return
    const key = `installed:${state.currentVersion}`
    const reveal = () => {
      if (dismissed.current !== key && !document.querySelector('[role="dialog"]')) setOpen(true)
    }
    reveal()
    const observer = new MutationObserver(reveal)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [state])
  const close = () => {
    if (preparing || state?.phase === 'installing') return
    dismissed.current = state?.installedNotes ? `installed:${state.currentVersion}` : state?.version
    setOpen(false)
    setError('')
    if (state?.installedNotes) void window.appUpdate?.acknowledge().catch(() => {})
  }
  const snoozeToday = () => {
    snoozeUpdateForToday()
    setSnoozedToday(true)
    setError('')
  }
  const install = async () => {
    if (preparing) return
    setPreparing(true)
    setError('')
    try {
      await prepareUpdateRestart()
      const next = await window.appUpdate!.install()
      setState(next)
      if (next.phase !== 'installing') resetUpdateRestart()
    } catch {
      resetUpdateRestart()
      setError('Salvataggio non completato. Il riavvio è stato rinviato: riprova dopo aver salvato il lavoro.')
    } finally { setPreparing(false) }
  }
  const busy = preparing || state?.phase === 'installing'
  const action = (work: () => Promise<unknown>) => { setError(''); void work().catch(() => setError('Operazione non riuscita. Riprova più tardi.')) }
  const download = () => {
    clearUpdateSnooze()
    setSnoozedToday(false)
    action(() => window.appUpdate!.download())
  }
  return <UpdateContext.Provider value={{ state, open: () => setOpen(true), download, install, busy, error, snoozedToday, snoozeToday }}>
    <div inert={busy} style={{ display: 'contents' }}>{children}</div>
    {open && state && createPortal(<div className="modal-overlay app-update-overlay" onKeyDown={event => {
      if (event.key === 'Escape') { event.stopPropagation(); close() }
    }}>
      <dialog className="modal-content app-update-panel" role="dialog" onCancel={event => { event.preventDefault(); close() }} aria-modal="true" aria-labelledby="app-update-title" tabIndex={-1} ref={panel}>
        <div className="modal-header">
          <h3 id="app-update-title">{state.installedNotes ? 'Lezionify è stato aggiornato' : 'Aggiornamenti di Lezionify'}</h3>
          <button type="button" className="modal-close" aria-label="Chiudi aggiornamenti" disabled={busy} onClick={close}>×</button>
        </div>
        <p className="app-update-version">Versione installata <strong>{state.currentVersion}</strong>{state.version ? ` → ${state.version}` : ''}</p>
        <div role="status" aria-live="polite">
          {!state.supported ? state.message : state.phase === 'checking' ? 'Controllo dei rilasci su GitHub…' :
            state.phase === 'current' ? 'Hai già la versione più recente disponibile.' :
            state.phase === 'available' ? 'È disponibile una nuova versione.' :
            state.phase === 'downloading' ? `Download in corso · ${Math.round(state.percent ?? 0)}%` :
            state.phase === 'ready' ? 'Aggiornamento scaricato e verificato. Pronto per il riavvio.' :
            state.phase === 'installing' || preparing ? 'Salvataggio e preparazione del riavvio…' : 'Il controllo avviene automaticamente ogni minuto.'}
        </div>
        {state.phase === 'downloading' && <progress max={100} value={state.percent ?? 0} aria-label="Download aggiornamento" />}
        {(state.installedNotes || state.notes) && <section className="app-update-notes" aria-label="Novità della versione"><h4>Cosa cambia</h4><div className="app-update-notes-body"><Suspense fallback={<p>Caricamento delle novità…</p>}><UpdateNotes skipHtml allowedElements={['h1', 'h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li', 'strong', 'em', 'code', 'pre', 'blockquote', 'br']}>{state.installedNotes ?? state.notes}</UpdateNotes></Suspense></div><p className="app-update-detail">Per le versioni intermedie consulta Tutti i rilasci.</p></section>}
        {state.size && <p className="app-update-detail">Pacchetto completo: {(state.size / 1024 / 1024).toFixed(1)} MB. Il download può essere più piccolo.</p>}
        {state.checkedAt && <p className="app-update-detail">Ultima verifica: {new Date(state.checkedAt).toLocaleString('it-IT')}</p>}
        {(state.message && state.supported) && <p role="status">{state.message}</p>}
        {error && <p role="alert">{error}</p>}
        {state.phase === 'ready' && <p>Lezionify salverà il lavoro aperto, interromperà le elaborazioni e svuoterà la coda, poi installerà l’aggiornamento e si riaprirà. Windows potrebbe chiedere i permessi.</p>}
        <div className="modal-actions app-update-actions">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => action(() => window.appUpdate!.openReleases())}>Tutti i rilasci ↗</button>
          {state.supported && ['idle', 'error', 'current'].includes(state.phase) && <button type="button" className="primary-button" onClick={() => action(() => window.appUpdate!.check())}>Controlla aggiornamenti</button>}
          {state.phase === 'available' && <button type="button" className="primary-button" onClick={download}>Aggiorna · scarica</button>}
          {state.phase === 'ready' && <button type="button" className="primary-button" disabled={busy} onClick={() => void install()}>Aggiorna ora</button>}
          <button type="button" className="secondary-button" disabled={busy} onClick={close}>{state.phase === 'available' || state.phase === 'ready' ? 'Più tardi' : 'Chiudi'}</button>
        </div>
      </dialog>
    </div>, document.fullscreenElement ?? document.body)}
  </UpdateContext.Provider>
}

export function AppUpdateHomeBanner() {
  const { state, open, download, install, busy, error, snoozedToday, snoozeToday } = useAppUpdates()
  if (!state || !state.supported) return null

  if (state.phase === 'downloading') {
    const pct = Math.max(0, Math.min(100, Math.round(state.percent ?? 0)))
    return (
      <aside className="app-update-home-banner is-downloading" role="status" aria-live="polite" aria-label="Download aggiornamento in corso">
        <div className="app-update-home-row">
          <span className="app-update-home-dot is-downloading" aria-hidden="true" />
          <span className="app-update-home-text">
            Sto scaricando{state.version ? ` v${state.version}` : ''}…
          </span>
          <div className="app-update-home-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Avanzamento download aggiornamento">
            <div className="app-update-home-progress-fill" style={{ width: `${Math.max(4, pct)}%` }} />
          </div>
          <span className="app-update-home-percent">{pct}%</span>
        </div>
      </aside>
    )
  }

  if (state.phase === 'installing' || busy) {
    return (
      <aside className="app-update-home-banner is-installing" role="status" aria-live="polite">
        <div className="app-update-home-row">
          <span className="app-update-home-dot is-downloading" aria-hidden="true" />
          <span className="app-update-home-text">Salvataggio e preparazione del riavvio…</span>
        </div>
      </aside>
    )
  }

  if (snoozedToday || isUpdateSnoozedToday()) return null

  if (state.phase === 'available') {
    return (
      <aside className="app-update-home-banner is-available" role="status" aria-live="polite" aria-label="Aggiornamento disponibile">
        <div className="app-update-home-row">
          <span className="app-update-home-dot" aria-hidden="true" />
          <span className="app-update-home-text">
            Nuovo aggiornamento{state.version ? ` v${state.version}` : ''} disponibile
          </span>
          <div className="app-update-home-actions">
            <button type="button" className="app-update-home-link" onClick={open}>
              Leggi di più
            </button>
            <button type="button" className="app-update-home-primary" onClick={download}>
              Scarica
            </button>
            <button type="button" className="app-update-home-ghost" onClick={snoozeToday}>
              Dopo
            </button>
          </div>
        </div>
      </aside>
    )
  }

  if (state.phase === 'ready') {
    return (
      <aside className="app-update-home-banner is-ready" role="status" aria-live="polite" aria-label="Aggiornamento pronto per l'installazione">
        <div className="app-update-home-row">
          <span className="app-update-home-dot is-ready" aria-hidden="true" />
          <span className="app-update-home-text">
            Aggiornamento{state.version ? ` v${state.version}` : ''} pronto
          </span>
          <div className="app-update-home-actions">
            <button type="button" className="app-update-home-primary" disabled={busy} onClick={() => void install()}>
              Installa ora
            </button>
            <button type="button" className="app-update-home-ghost" disabled={busy} onClick={snoozeToday}>
              Dopo
            </button>
          </div>
        </div>
        {error && <p className="app-update-home-error" role="alert">{error}</p>}
      </aside>
    )
  }

  return null
}

declare const __WINDOWS_RELEASES__: Record<string, string>
const historyFiles = typeof __WINDOWS_RELEASES__ === 'undefined' ? {} : __WINDOWS_RELEASES__
const releases = Object.entries(historyFiles).map(([version, notes]) => ({ version, notes }))
  .sort((a, b) => b.version.localeCompare(a.version, 'it', { numeric: true }))

function ReleaseHistory() {
  const [query, setQuery] = useState('')
  const matches = releases.filter(({ version, notes }) => (version + ' ' + notes).toLowerCase().includes(query.trim().toLowerCase()))
  return <details className="update-history">
    <summary>Cronologia aggiornamenti ({releases.length})</summary>
    <input type="search" aria-label="Cerca negli aggiornamenti" placeholder="Cerca versione o novità…" value={query} onChange={event => setQuery(event.target.value)} />
    {!matches.length && <p>Nessun aggiornamento trovato.</p>}
    {matches.map(({ version, notes }) => <details key={version}>
      <summary>Lezionify {version}</summary>
      <Suspense fallback={<p>Caricamento…</p>}><UpdateNotes skipHtml disallowedElements={['img', 'a']} unwrapDisallowed>{notes.replace(/^# .*\n/, '')}</UpdateNotes></Suspense>
    </details>)}
  </details>
}

export function AppUpdateSettings({ onClose }: { onClose: () => void }) {
  const updates = useAppUpdates()
  if (!updates.state) return null
  return <section className="publishing-settings">
    <h4>Aggiornamenti dell’app</h4>
    <p>Lezionify {updates.state.currentVersion} · {updates.state.phase === 'ready' ? 'Aggiornamento pronto' : updates.state.version ? `Disponibile ${updates.state.version}` : 'Controllo automatico ogni minuto'}</p>
    <button type="button" className="secondary-button" onClick={() => { onClose(); updates.open() }}>Versione, novità e aggiornamenti</button>
    <ReleaseHistory />
  </section>
}
