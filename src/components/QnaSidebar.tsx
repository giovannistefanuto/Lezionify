import { useUpdateSave } from '../hooks/useUpdateSave'
import React, { useRef, useEffect, useLayoutEffect, useCallback } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import { getQnaModelFallbackChain, qnaThinkingLabel, qnaThinkingConfig } from '../../shared/qnaModelPolicy'
import type { GeminiModel, QnaThread, QnaMessage, QnaStatusUpdate } from '../../shared/archive'
import '../qna.css'
import { useNumericPreference } from '../hooks/useNumericPreference'
import { QnaImagePreview } from './QnaImagePreview'
import { normalizeDisplayMath } from '../utils/markdownMath'
import { copyRenderedMath } from '../utils/copyMath'

interface QnaSidebarProps {
  configuredModel?: string
  threads: QnaThread[]
  activeThreadId: string | null
  setActiveThreadId: (id: string | null) => void
  isGenerating: boolean
  isCancelling?: boolean
  qnaStatus?: QnaStatusUpdate | null
  error: string | null
  onSendMessage: (threadId: string, text: string, useFullContext: boolean, includeOtherQna?: boolean, responseLength?: 'brief' | 'medium' | 'long', searchOnline?: boolean, thinkDeeper?: boolean) => void | boolean | Promise<void | boolean>
  onCancelMessage?: () => void | Promise<void>
  onRegenerateMessage?: (threadId: string, index: number) => unknown
  onDeleteThread: (threadId: string) => void
  onClose: () => void
  onRemoveImage?: (threadId: string, id: string) => void
  onCompositionChange?: (active: boolean) => void
  onSelectSlides?: () => void
  onNewQuestion?: () => void
}

function AnchorContext({ thread }: { thread: QnaThread }) {
  const [expanded, setExpanded] = React.useState(false)
  const [overflows, setOverflows] = React.useState(false)
  const quoteRef = useRef<HTMLDivElement>(null)
  const quoteId = React.useId()

  useEffect(() => {
    const quote = quoteRef.current
    if (!quote) return
    const measure = () => {
      const lineHeight = Number.parseFloat(getComputedStyle(quote).lineHeight)
      setOverflows(quote.scrollHeight > lineHeight * 3 + 1)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(quote)
    return () => observer.disconnect()
  }, [thread.quote])

  return (
    <div className="qna-anchor-context">
      <div className="qna-context-label">Ancorato a:</div>
      <div ref={quoteRef} id={quoteId} className={`qna-context-quote ${expanded ? 'is-expanded' : 'is-collapsed'}`}>
        <ReactMarkdown remarkPlugins={[remarkMath, remarkGfm]} rehypePlugins={[rehypeKatex]}>
          {normalizeDisplayMath(thread.quote)}
        </ReactMarkdown>
      </div>
      {(overflows || expanded) && (
        <button className="qna-anchor-toggle" aria-expanded={expanded} aria-controls={quoteId} onClick={() => setExpanded(value => !value)}>
          {expanded ? 'Riduci' : '… Mostra tutto'}
        </button>
      )}
      {thread.contextHeading && <div className="qna-context-heading">In: {thread.contextHeading}</div>}
    </div>
  )
}

export function QnaSidebar({
  configuredModel,
  threads,
  activeThreadId,
  setActiveThreadId,
  isGenerating,
  isCancelling = false,
  qnaStatus,
  error,
  onSendMessage,
  onCancelMessage,
  onRegenerateMessage,
  onDeleteThread,
  onClose,
  onRemoveImage,
  onCompositionChange,
  onSelectSlides,
  onNewQuestion
}: QnaSidebarProps) {
  const [inputText, setInputText] = React.useState('')
  const [useFullContext, setUseFullContext] = React.useState(true)
  const [includeOtherQna, setIncludeOtherQna] = React.useState(false)
  const [searchOnline, setSearchOnline] = React.useState(false)
  const [requestedThinking, setThinkDeeper] = React.useState(false)
  const supportsThinking = Boolean(qnaThinkingConfig(configuredModel ?? 'gemini-3.5-flash-lite', true).thinkingConfig)
  const thinkDeeper = requestedThinking && supportsThinking
  const [optionsOpen, setOptionsOpen] = React.useState(false)
  const plannedModel = getQnaModelFallbackChain(configuredModel as GeminiModel | undefined, thinkDeeper).preferred
  const activeThreadRef = React.useRef(activeThreadId)
  activeThreadRef.current = activeThreadId
  const [responseLength, setResponseLength] = React.useState<'brief' | 'medium' | 'long'>('brief')
  const questionRef = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (!activeThreadId) return
    setUseFullContext(true)
    setIncludeOtherQna(false)
    setSearchOnline(false)
    setThinkDeeper(false)
    setResponseLength('brief')
  }, [activeThreadId])
  const [textZoom, setTextZoom] = useNumericPreference('lezionify:qna-text-zoom:v1', 1, 0.8, 2)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const lastThreadId = useRef<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (activeThreadId) lastThreadId.current = activeThreadId
    else if (lastThreadId.current) Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[data-thread-id]') ?? []).find(item => item.dataset.threadId === lastThreadId.current)?.focus()
  }, [activeThreadId])
  useEffect(() => {
    const sidebar = sidebarRef.current
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return
      event.preventDefault()
      setTextZoom(textZoom + (event.deltaY < 0 ? 0.1 : -0.1))
    }
    sidebar?.addEventListener('wheel', wheel, { passive: false })
    return () => sidebar?.removeEventListener('wheel', wheel)
  }, [textZoom, setTextZoom])
  
  const messagesRef = useRef<HTMLDivElement>(null)
  const anchor = useRef<{ index: number; fraction: number; width: number } | null>(null)
  const activeThread = threads.find(t => t.id === activeThreadId)
  useEffect(() => {
    setInputText(activeThreadId ? localStorage.getItem('lezionify:qna-draft:' + activeThreadId) || '' : '')
    onCompositionChange?.(false)
    if (activeThreadId) questionRef.current?.focus({ preventScroll: true })
    return () => onCompositionChange?.(false)
  }, [activeThreadId, onCompositionChange])
  useUpdateSave(async () => {
    if (activeThreadId) {
      const key = 'lezionify:qna-draft:' + activeThreadId
      if (inputText) localStorage.setItem(key, inputText)
      else localStorage.removeItem(key)
    }
  })
  const userCount = activeThread?.messages.filter(message => message.role === 'user').length ?? 0
  const rememberPosition = useCallback(() => {
    const container = messagesRef.current
    if (!container) return
    const top = container.getBoundingClientRect().top
    const messages = Array.from(container.querySelectorAll<HTMLElement>('.qna-message'))
    const index = messages.findIndex(message => message.getBoundingClientRect().bottom > top)
    if (index < 0) { anchor.current = null; return }
    const bounds = messages[index].getBoundingClientRect()
    anchor.current = { index, fraction: (top - bounds.top) / Math.max(1, bounds.height), width: container.clientWidth }
  }, [])

  useLayoutEffect(() => {
    const container = messagesRef.current
    if (!container) return
    // Move to the latest question once, then leave streaming and completion alone.
    const questions = container.querySelectorAll<HTMLElement>('.qna-message.user')
    const question = questions[questions.length - 1]
    if (question) container.scrollTop += question.getBoundingClientRect().top - container.getBoundingClientRect().top - 16
    else container.scrollTop = 0
    rememberPosition()
  }, [activeThreadId, userCount, rememberPosition])

  useLayoutEffect(() => { rememberPosition() }, [activeThread?.messages, rememberPosition])
  useEffect(() => {
    const container = messagesRef.current
    if (!container) return
    let previousWidth = container.clientWidth
    const observer = new ResizeObserver(() => {
      if (previousWidth === container.clientWidth) return
      previousWidth = container.clientWidth
      const saved = anchor.current
      const message = saved && container.querySelectorAll<HTMLElement>('.qna-message')[saved.index]
      if (message && saved) {
        const bounds = message.getBoundingClientRect()
        container.scrollTop += bounds.top - container.getBoundingClientRect().top + saved.fraction * bounds.height
      }
      rememberPosition()
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [activeThreadId, rememberPosition])

  useLayoutEffect(() => {
    const container = messagesRef.current
    const saved = anchor.current
    const message = saved && container?.querySelectorAll<HTMLElement>('.qna-message')[saved.index]
    if (container && message && saved) {
      const bounds = message.getBoundingClientRect()
      container.scrollTop += bounds.top - container.getBoundingClientRect().top + saved.fraction * bounds.height
      rememberPosition()
    }
  }, [textZoom, rememberPosition])

  if (!activeThreadId) {
    if (threads.length === 0 && !onNewQuestion) return <div className="qna-sidebar collapsed"><div className="qna-sidebar-header"><h3>Domande sulla lezione</h3><button className="qna-close-btn" onClick={onClose} aria-label="Chiudi Q&A">✕</button></div><p className="qna-empty-state">Nessuna discussione. Seleziona un passaggio della lezione per fare una domanda.</p></div>
    return (
      <div className="qna-sidebar collapsed">
        <div className="qna-sidebar-header">
          <h3>Domande sulla lezione ({threads.length})</h3>
          <button className="qna-close-btn" aria-label="Chiudi Q&A" onClick={onClose}>✕</button>
        </div>
        {onNewQuestion && <button className="primary-button small" disabled={isGenerating} onClick={onNewQuestion}>+ Nuova domanda sulla lezione</button>}
        {threads.length === 0 && <p className="qna-empty-state">Fai una domanda sulla lezione o seleziona un passaggio nel testo.</p>}
        <div className="qna-thread-list" ref={listRef}>
          {threads.map(t => (
            <button type="button" key={t.id} data-thread-id={t.id} aria-current={lastThreadId.current === t.id ? 'true' : undefined} aria-label={`Apri discussione: ${t.quote.substring(0, 80)}`} className="qna-thread-summary" onClick={() => setActiveThreadId(t.id)}>
              <span className="qna-quote-preview">"{t.quote.substring(0, 50)}{t.quote.length > 50 ? '...' : ''}"</span>
              <span className="qna-msg-count">{t.messages.length} msg</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (!activeThread) return null

  const handleSend = async () => {
    if (!inputText.trim() || isGenerating) return
    setOptionsOpen(false)
    const draft = inputText
    const threadId = activeThread.id
    localStorage.removeItem('lezionify:qna-draft:' + threadId)
    setInputText('')
    onCompositionChange?.(false)
    const restoreDraft = () => {
      if (activeThreadRef.current === threadId) {
        setInputText(current => current || draft)
        onCompositionChange?.(true)
        requestAnimationFrame(() => questionRef.current?.focus({ preventScroll: true }))
      }
    }
    try {
      if (await onSendMessage(threadId, draft, useFullContext, includeOtherQna, responseLength, searchOnline, thinkDeeper) === false) restoreDraft()
      else setSearchOnline(false)
    } catch { restoreDraft() }
  }

  return (
    <div ref={sidebarRef} className="qna-sidebar expanded" style={{ '--qna-text-size': `${14 * textZoom}px` } as React.CSSProperties}>
      <div className="qna-sidebar-header">
        <button className="qna-back-btn" aria-label="Torna alle discussioni" onClick={() => setActiveThreadId(null)}>←</button>
        <h3>Domanda sulla lezione</h3>
        <button className="qna-close-btn" aria-label="Chiudi Q&A" onClick={onClose}>✕</button>
        <button className="qna-delete-btn" onClick={() => onDeleteThread(activeThread.id)} title="Elimina Discussione">🗑️</button>
      </div>
      
      <div className="qna-text-controls focus-zoom-group" role="group" aria-label="Dimensione testo Q&A">
        <span className="focus-zoom-label">Zoom Q&amp;A</span>
        <button type="button" aria-label="Riduci testo Q&A" disabled={textZoom <= 0.8} onClick={() => setTextZoom(textZoom - 0.1)}>−</button>
        <button type="button" aria-label="Ripristina testo Q&A" onClick={() => setTextZoom(1)}>{Math.round(textZoom * 100)}%</button>
        <button type="button" aria-label="Ingrandisci testo Q&A" disabled={textZoom >= 2} onClick={() => setTextZoom(textZoom + 0.1)}>+</button>
      </div>
      <div ref={messagesRef} className="qna-messages-container" onScroll={() => {
        if (!anchor.current || anchor.current.width === messagesRef.current?.clientWidth) rememberPosition()
      }}>
      <AnchorContext key={activeThread.id} thread={activeThread} />
      {Boolean(activeThread.attachmentIds?.length) && <section className="qna-active-images" aria-label="Slide che saranno inviate a Gemini">
        <p>Queste slide saranno inviate a Gemini con ogni nuova domanda finché restano attive.</p>
        {activeThread.attachmentIds!.map(id => <div key={id}><QnaImagePreview id={id} /><button type="button" disabled={isGenerating} onClick={() => onRemoveImage?.(activeThread.id, id)}>Rimuovi dagli invii successivi</button></div>)}
      </section>}

        {activeThread.messages.length === 0 && (
          <div className="qna-empty-state">
            Cosa vuoi chiedere a Gemini riguardo a questo testo?
          </div>
        )}
        {activeThread.messages.map((m, idx) => {
          // Converte i delimitatori standard LaTeX usati da Gemini in dollari (supportati da remark-math)
          const sanitizedText = normalizeDisplayMath(m.text)
          const questionIndex = m.role === 'user' ? idx : activeThread.messages.slice(0, idx).findLastIndex(message => message.role === 'user')
          const question = activeThread.messages[questionIndex]
          const actions = question?.request && (m.role === 'ai' || idx === activeThread.messages.length - 1) && !(isGenerating && idx === activeThread.messages.length - 1)

          return (
            <div key={idx} className={`qna-message ${m.role}`}>
              <div className="qna-message-role">{m.role === 'user' ? 'Tu' : 'Gemini'}</div>
              {m.role === 'ai' && m.model && <small className="qna-model-info">Modello: {m.model}, Think: {m.thinking ?? 'non registrato'}</small>}
              {Boolean(m.attachmentIds?.length) && <div className="qna-message-slides" aria-label="Slide allegate a questa domanda">{m.attachmentIds!.map(id => <QnaImagePreview key={id} id={id} />)}</div>}
              <div className="qna-message-content" onCopy={copyRenderedMath}>
                {m.role === 'ai' && !m.text && isGenerating && idx === activeThread.messages.length - 1 ? (
                  <div className="qna-typing-log" role="status" aria-live="polite">
                    <div className="qna-typing-spinner">
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                    </div>
                    <div className="qna-status-badge">
                      <span className="qna-status-icon">
                        {qnaStatus?.phase === 'rotating_key' ? '🔄' : qnaStatus?.phase === 'streaming' ? '⚡' : '🤖'}
                      </span>
                      <span className="qna-status-message">
                        {qnaStatus?.message || 'Inizializzazione richiesta con Google Gemini...'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <>
                    <ReactMarkdown
                      remarkPlugins={[remarkMath, remarkGfm]}
                      rehypePlugins={[rehypeKatex]}
                    >
                      {sanitizedText}
                    </ReactMarkdown>
                    {isGenerating && idx === activeThread.messages.length - 1 && qnaStatus && qnaStatus.phase === 'streaming' && (
                      <div className="qna-streaming-badge">
                        <span className="streaming-pulse" />
                        <span>{qnaStatus.message}</span>
                      </div>
                    )}
                  </>
                )}
              </div>
              {actions && <QnaMessageActions question={question} canThink={supportsThinking && m.role === 'ai' && m.thinking !== 'HIGH'} busy={isGenerating} onThink={() => onRegenerateMessage?.(activeThread.id, questionIndex)} />}
            </div>
          )
        })}
        {error && <div className="qna-error" role="alert">{error} {inputText.trim() && !isGenerating && <button type="button" className="secondary-button" onClick={handleSend}>Riprova</button>}</div>}
      </div>

      <div className="qna-input-container">
        {onSelectSlides && <div className="qna-slide-actions">
          <button type="button" className="secondary-button small" aria-label="Allega slide dal PDF"
            disabled={isGenerating} onClick={onSelectSlides}>Allega slide</button>
        </div>}
        <details className="qna-options" open={optionsOpen} onToggle={event => setOptionsOpen(event.currentTarget.open)}>
          <summary>Opzioni risposta · {responseLength === 'brief' ? 'Breve' : responseLength === 'medium' ? 'Media' : 'Lunga'}{thinkDeeper ? ' · Think HIGH' : ''}</summary>
        <div role="group" aria-label="Lunghezza risposta Q&A" className="qna-length-toggle">
          {(['brief', 'medium', 'long'] as const).map(value => <button key={value} type="button" aria-pressed={responseLength === value} disabled={isGenerating} onClick={() => setResponseLength(value)}>{value === 'brief' ? 'Breve' : value === 'medium' ? 'Media' : 'Lunga'}</button>)}
        </div>
        <label className="qna-context-toggle">
          <input 
            type="checkbox" 
            checked={useFullContext} 
            onChange={e => setUseFullContext(e.target.checked)} 
            disabled={isGenerating}
          />
          📚 Includi intera lezione come contesto
        </label>
        <label className="qna-context-toggle">
          <input type="checkbox" checked={includeOtherQna} disabled={isGenerating} onChange={event => setIncludeOtherQna(event.target.checked)} />
          Includi altri Q&amp;A pertinenti di questa lezione
        </label>
        {includeOtherQna && <small>Invia anche estratti di altre discussioni pertinenti (massimo 5). Le risposte AI non sono fonti originali.</small>}
        <label className="qna-context-toggle"><input type="checkbox" checked={thinkDeeper} disabled={isGenerating || !supportsThinking} onChange={event => setThinkDeeper(event.target.checked)} />Pensa di più</label>
        <small className="qna-model-info">Previsto · Modello: {plannedModel}, Think: {qnaThinkingLabel(plannedModel, thinkDeeper)}</small>
        {!supportsThinking && <small>Il ragionamento configurabile non è verificato per questo modello. Scegli un modello compatibile nelle Impostazioni.</small>}
        {thinkDeeper && <small>Può richiedere più tempo e credito API. La lunghezza resta quella scelta.</small>}
        <label className="qna-context-toggle"><input type="checkbox" checked={searchOnline} disabled={isGenerating} onChange={event => setSearchOnline(event.target.checked)} />Cerca online per questa domanda</label>
        {searchOnline && <small>Gemini può inviare query derivate dalla domanda e dal contesto a Google Search. Possono applicarsi costi aggiuntivi secondo il tuo piano. Le fonti web saranno separate dalla lezione.</small>}
        </details>
        <div className="qna-input-row">
          <textarea aria-label="Domanda sulla lezione"
            ref={questionRef}
            value={inputText}
            onFocus={() => onCompositionChange?.(true)}
            onChange={e => { setInputText(e.target.value); onCompositionChange?.(true) }}
            placeholder="Chiedi spiegazioni, fai esempi..."
            disabled={isGenerating}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                handleSend()
              }
            }}
          />
          {isGenerating && onCancelMessage ? (
            <button type="button" className="qna-cancel-btn" onClick={() => void onCancelMessage()} disabled={isCancelling} aria-label="Annulla domanda">
              {isCancelling ? 'Annullamento…' : 'Annulla'}
            </button>
          ) : (
            <button className="qna-send-btn" onClick={handleSend} disabled={!inputText.trim() || isGenerating}>
              Invia
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function QnaMessageActions({ question, canThink, busy, onThink }: { question: QnaMessage; canThink: boolean; busy: boolean; onThink: () => void }) {
  const [status, setStatus] = React.useState('')
  const request = question.request!
  const copy = async (imageId?: string) => {
    try {
      if (imageId) {
        const { data } = await window.archive.readQnaImage(imageId)
        const blob = await (await fetch(`data:image/png;base64,${data}`)).blob()
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      } else {
        await navigator.clipboard.writeText(`ISTRUZIONI DI SISTEMA\n${request.systemInstruction}\n\n${request.attachmentIds.map((_id, index) => request.attachmentPages?.[index] ? `Slide allegata: pagina ${request.attachmentPages[index]}.` : `Slide allegata: ${index + 1}.`).join('\n')}\nDOMANDA\n${request.question}`)
      }
      setStatus(imageId ? 'Slide copiata' : 'Richiesta copiata')
    } catch { setStatus('Copia non riuscita. Riprova.') }
  }
  return <footer className="qna-message-actions">
    {canThink && <button disabled={busy} onClick={onThink}>Rigenera con Think</button>}
    <button onClick={() => void copy()}>Copia richiesta</button>
    {request.attachmentIds.map((id, index) => <button key={id} onClick={() => void copy(id)}>Copia slide {index + 1}</button>)}
    {status && <span role="status">{status}</span>}
  </footer>
}
