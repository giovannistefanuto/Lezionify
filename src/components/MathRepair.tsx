import { useEffect, useRef, useState } from 'react'

type Language = 'it' | 'en'
export function MathRepairControl({
  lectureId,
  language,
  disabled,
  onUpdated,
  hideButton = false,
  triggerToken = 0,
  onBusyChange
}: {
  lectureId: string
  language: Language
  disabled: boolean
  onUpdated?: (markdown: string, language?: Language) => void
  hideButton?: boolean
  triggerToken?: number
  onBusyChange?: (busy: boolean) => void
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const updated = useRef(onUpdated)
  updated.current = onUpdated
  const busyChangeRef = useRef(onBusyChange)
  busyChangeRef.current = onBusyChange
  const seen = useRef('')
  const epoch = useRef(0)
  const lastTriggerToken = useRef(triggerToken)
  useEffect(() => {
    busyChangeRef.current?.(busy)
  }, [busy])
  useEffect(() => {
    let active = true
    const version = ++epoch.current
    setBusy(false)
    seen.current = ''
    setMessage('')
    setError('')
    const refresh = async () => {
      if (!window.archive.getMathRepairStatus) return
      try {
        const status = (await window.archive.getMathRepairStatus(lectureId))[
          language
        ]
        if (!active || !status) return
        if (status.status === 'pending' || status.status === 'running')
          setMessage(
            'Riparazione formule in background… Puoi continuare a studiare.'
          )
        if (status.status === 'failed') {
          setMessage('')
          setError(status.error || 'Riparazione non completata: riprova.')
        }
        if (status.status === 'completed' && status.at !== seen.current) {
          const markdown =
            language === 'it'
              ? await window.archive.readMarkdown(lectureId)
              : await window.archive.readMarkdownEn(lectureId)
          if (active && markdown !== null) {
            seen.current = status.at
            updated.current?.(markdown, language)
            setMessage('Controllo formule completato.')
            setError('')
          }
        }
      } catch {
        if (active)
          setError('Impossibile leggere lo stato delle formule. Riprova.')
      }
    }
    void refresh()
    const timer = setInterval(() => void refresh(), 3000)
    return () => {
      active = false
      epoch.current = version + 1
      clearInterval(timer)
    }
  }, [lectureId, language])
  const runRepair = () => {
    if (disabled || busy || !window.archive.repairLectureMath) return
    const token = epoch.current
    setBusy(true)
    setError('')
    setMessage('Controllo formule…')
    void window.archive
      .repairLectureMath(lectureId, language)
      .then((result) => {
        if (token !== epoch.current) return
        if (!result.success) {
          setMessage('')
          setError(result.error || 'Riparazione non completata.')
        } else {
          if (result.markdown !== undefined)
            updated.current?.(result.markdown, language)
          setMessage(
            result.changed
              ? `${result.changed} formule corrette. Versione precedente conservata.`
              : 'Nessun errore KaTeX rilevato: nessuna chiamata Gemini.'
          )
        }
      })
      .catch(() => {
        if (token === epoch.current) {
          setMessage('')
          setError('Riparazione non riuscita. Riprova.')
        }
      })
      .finally(() => {
        if (token === epoch.current) setBusy(false)
      })
  }

  const runRepairRef = useRef(runRepair)
  runRepairRef.current = runRepair

  useEffect(() => {
    if (triggerToken <= lastTriggerToken.current) return
    lastTriggerToken.current = triggerToken
    runRepairRef.current()
  }, [triggerToken])

  if (hideButton && !message && !error) return null

  return (
    <div className="math-repair-control">
      {!hideButton && (
        <button
          type="button"
          disabled={disabled || busy || !window.archive.repairLectureMath}
          onClick={runRepair}
        >
          {busy ? 'Correzione in corso…' : 'Correggi formule con Gemini'}
        </button>
      )}
      {message && <small role="status">{message}</small>}
      {error && <small role="alert">{error}</small>}
    </div>
  )
}

export function MathRepairSettings() {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void window.archive
      .getSettings()
      .then((value) => {
        if (active) setEnabled(value.autoRepairMathAfterTranslation === true)
      })
      .catch(() => {
        if (active) setError('Impossibile leggere la preferenza formule.')
      })
    return () => {
      active = false
    }
  }, [])
  return (
    <section className="publishing-settings">
      <h4>Formule delle dispense</h4>
      <label>
        <input
          type="checkbox"
          checked={enabled ?? false}
          disabled={enabled === null || busy}
          onChange={(event) => {
            const next = event.target.checked
            setBusy(true)
            setError('')
            void window.archive
              .saveSettings({ autoRepairMathAfterTranslation: next })
              .then((value) =>
                setEnabled(value.autoRepairMathAfterTranslation === true)
              )
              .catch(() => setError('Preferenza non salvata. Riprova.'))
              .finally(() => setBusy(false))
          }}
        />{' '}
        Correggi con Gemini le formule non valide dopo la traduzione
      </label>
      <p>
        Opzione disattivata per default. Dopo il salvataggio ENG, controlla ITA
        ed ENG e invia a Gemini soltanto le formule con errori KaTeX. Usa la
        quota API; conserva il testo e una copia locale precedente. La
        correzione della sintassi non garantisce la correttezza matematica.
      </p>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
