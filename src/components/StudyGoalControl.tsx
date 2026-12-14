import { useEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { formatLocalCalendarDate } from '../../shared/calendarDate'
import { contentFingerprint } from '../utils/readingPosition'
import {
  goalBlockAt,
  goalDwell,
  readGoals,
  resolveGoal,
  type StudyGoal
} from '../utils/studyGoal'
import { STUDY_TICK_EVENT, studySurfaceBlocked } from '../utils/studyActivity'
import './studyGoal.css'

function documentBlocks(root: HTMLElement) {
  const body = root.querySelector<HTMLElement>('.markdown-body')
  if (!body) return null
  const headings = [
    ...body.querySelectorAll<HTMLElement>(':scope > :is(h1,h2,h3,h4,h5,h6)')
  ]
  let section = -1
  const blocks = [...body.children].flatMap((node) => {
    if (!(node instanceof HTMLElement)) return []
    const heading = headings.indexOf(node)
    if (heading >= 0) {
      section = heading
      return []
    }
    if (!node.matches('p,ul,ol,pre,blockquote,table,.markdown-alert')) return []
    const clone = node.cloneNode(true) as HTMLElement
    clone
      .querySelectorAll('.katex-mathml,button')
      .forEach((child) => child.remove())
    const text = clone.textContent?.trim() ?? ''
    return [
      {
        node,
        section,
        words: Math.max(1, text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0),
        text
      }
    ]
  })
  return {
    body,
    blocks,
    headings: headings.map((node) => ({
      level: Number(node.tagName[1]),
      text: node.textContent ?? ''
    }))
  }
}

export function StudyGoalControl({
  lectureId,
  language,
  markdown,
  rootRef,
  focus,
  active
}: {
  lectureId: string
  language: string
  markdown: string
  rootRef: RefObject<HTMLDivElement | null>
  focus: boolean
  active: boolean
}) {
  const [goals, setGoals] = useState(() => readGoals(lectureId))
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [choice, setChoice] = useState('remaining25')
  const [paragraph, setParagraph] = useState(0)
  const [error, setError] = useState('')
  const [clockDay, setClockDay] = useState(formatLocalCalendarDate)
  const [portal, setPortal] = useState<HTMLElement | null>(null)
  const [aligned, setAligned] = useState(true)
  const [options, setOptions] = useState<
    { index: number; label: string; after: boolean }[]
  >([])
  const dialog = useRef<HTMLDialogElement>(null)
  const activeRef = useRef(active)
  activeRef.current = active
  const openRef = useRef(open)
  openRef.current = open
  const dwell = useRef(0)
  const goal = goals.at(-1)
  const today = clockDay
  const current = goal?.status !== 'superseded' ? goal : undefined
  const currentRef = useRef(current)
  currentRef.current = current
  const goalId = current?.id
  const fingerprint = contentFingerprint(markdown)
  const save = (next: StudyGoal[]) => {
    try {
      localStorage.setItem(
        'lezionify.study-goals.v1:' + lectureId,
        JSON.stringify(next.slice(-500))
      )
      setGoals(next.slice(-500))
      setError('')
      return true
    } catch {
      setError('Obiettivo non salvato. Libera spazio locale e riprova.')
      return false
    }
  }
  const finish = (method: 'manual' | 'automatic') => {
    if (!current || current.status !== 'active') return
    save(
      goals.map((item) =>
        item.id === current.id
          ? {
              ...item,
              status: 'completed',
              method,
              completedAt: new Date().toISOString()
            }
          : item
      )
    )
  }
  const finishRef = useRef(finish)
  finishRef.current = finish
  const showMenu = () => {
    setEditing(!current)
    setOpen(true)
  }
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement
    const panel = dialog.current
    panel?.showModal()
    const root = rootRef.current,
      info = root && documentBlocks(root)
    if (root && info) {
      const top = root.getBoundingClientRect().top
      setOptions(
        info.blocks.map((block, index) => ({
          index,
          label: `${index + 1}. ${block.text.slice(0, 100)}`,
          after: block.node.getBoundingClientRect().bottom > top
        }))
      )
      setParagraph(
        Math.max(
          0,
          info.blocks.findIndex(
            (block) => block.node.getBoundingClientRect().bottom > top
          )
        )
      )
    }
    return () => {
      panel?.close()
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true })
    }
  }, [open, rootRef])
  useEffect(() => {
    const timer = setInterval(
      () => setClockDay(formatLocalCalendarDate()),
      1000
    )
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    dwell.current = 0
  }, [active, open])
  useEffect(() => {
    const current = currentRef.current
    const root = rootRef.current,
      info = root && documentBlocks(root)
    if (!root || !info || !current) {
      setPortal(null)
      return
    }
    const index = resolveGoal(
      current.anchor,
      language,
      fingerprint,
      info.headings,
      info.blocks
    )
    setAligned(index !== null)
    if (index === null) {
      setPortal(null)
      return
    }
    const marker = document.createElement('span')
    marker.className = 'study-goal-marker-host'
    marker.dataset.studyGoalMarker = ''
    const oldPosition = info.body.style.position
    if (getComputedStyle(info.body).position === 'static')
      info.body.style.position = 'relative'
    info.body.append(marker)
    const spacer = document.createElement('div')
    spacer.className = 'study-goal-end-space'
    spacer.setAttribute('aria-hidden', 'true')
    if (index === info.blocks.length - 1)
      info.body.parentElement?.append(spacer)
    const layout = () => {
      const bounds = info.body.getBoundingClientRect()
      const scale = bounds.width / Math.max(1, info.body.offsetWidth)
      marker.style.top = `${(info.blocks[index].node.getBoundingClientRect().bottom - bounds.top) / scale}px`
      spacer.style.height = `${(root.clientHeight + 80) / scale}px`
    }
    layout()
    setPortal(marker)
    const observer = new ResizeObserver(layout)
    observer.observe(root)
    observer.observe(info.body)
    dwell.current = 0
    let last = performance.now()
    const tick = (event: Event) => {
      if ((event as CustomEvent).detail?.lectureId !== lectureId) return
      const now = performance.now(),
        elapsed = (now - last) / 1000
      last = now
      const liveGoal = currentRef.current
      const eligible =
        focus &&
        activeRef.current &&
        liveGoal?.status === 'active' &&
        liveGoal.day === formatLocalCalendarDate() &&
        !studySurfaceBlocked() &&
        !document.querySelector('[data-dictionary-overlay],dialog[open]') &&
        !openRef.current &&
        marker.getBoundingClientRect().bottom < root.getBoundingClientRect().top
      dwell.current = goalDwell(dwell.current, elapsed, eligible)
      if (dwell.current >= 30) {
        dwell.current = 0
        finishRef.current('automatic')
      }
    }
    const reset = () => {
      dwell.current = 0
      last = performance.now()
    }
    // Reset immediately when the line returns to view, even between credited ticks.
    const scroll = () => {
      if (
        marker.getBoundingClientRect().bottom >=
        root.getBoundingClientRect().top
      )
        reset()
    }
    root.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('blur', reset)
    document.addEventListener('visibilitychange', reset)
    document.addEventListener(STUDY_TICK_EVENT, tick)
    return () => {
      observer.disconnect()
      marker.remove()
      spacer.remove()
      info.body.style.position = oldPosition
      root.removeEventListener('scroll', scroll)
      window.removeEventListener('blur', reset)
      document.removeEventListener('visibilitychange', reset)
      document.removeEventListener(STUDY_TICK_EVENT, tick)
    }
  }, [goalId, fingerprint, language, rootRef, focus, lectureId])
  const setTarget = () => {
    const root = rootRef.current,
      info = root && documentBlocks(root)
    if (!root || !info?.blocks.length) return
    const top = root.getBoundingClientRect().top
    const passedWords = info.blocks.reduce(
      (sum, block) =>
        sum +
        (block.node.getBoundingClientRect().bottom <= top ? block.words : 0),
      0
    )
    const total = info.blocks.reduce((sum, block) => sum + block.words, 0)
    const passed = passedWords / total
    const fraction =
      choice === 'half'
        ? 0.5
        : choice === 'end'
          ? 1
          : passed + (1 - passed) * (choice === 'remaining25' ? 0.25 : 0.5)
    const index =
      choice === 'paragraph' ? paragraph : goalBlockAt(info.blocks, fraction)
    if (
      !info.blocks[index] ||
      info.blocks[index].node.getBoundingClientRect().bottom <= top
    ) {
      setError(
        'Questo punto è già alle tue spalle. Scegli un obiettivo più avanti.'
      )
      return
    }
    const block = info.blocks[index]
    const inSection = info.blocks.filter(
      (item) => item.section === block.section
    )
    const offset = inSection.indexOf(block)
    const anchor = {
      language,
      fingerprint,
      index,
      section: block.section,
      headings: info.headings,
      fraction:
        inSection
          .slice(0, offset + 1)
          .reduce((sum, item) => sum + item.words, 0) /
        inSection.reduce((sum, item) => sum + item.words, 0)
    }
    const goal: StudyGoal = {
      id: crypto.randomUUID(),
      day: formatLocalCalendarDate(),
      status: 'active',
      anchor,
      label: `Paragrafo ${index + 1} · ${Math.round((info.blocks.slice(0, index + 1).reduce((sum, item) => sum + item.words, 0) / total) * 100)}%`
    }
    if (
      save([
        ...goals.map((item) =>
          item.status === 'active'
            ? { ...item, status: 'superseded' as const }
            : item
        ),
        goal
      ])
    )
      setOpen(false)
  }
  const reached = goals.filter((item) => item.status === 'completed').length
  const attempted = goals.filter((item) => item.status !== 'superseded').length
  return (
    <>
      <button
        type="button"
        className="secondary-button small study-goal-trigger"
        onClick={showMenu}
      >
        {current?.status === 'completed'
          ? '✓ Obiettivo raggiunto'
          : current
            ? current.day === today
              ? '◎ Obiettivo di oggi'
              : '◎ Obiettivo precedente'
            : '◎ Imposta obiettivo'}
      </button>
      {error && !open && <span role="alert">{error}</span>}
      {portal &&
        createPortal(
          <button
            type="button"
            className={`study-goal-line ${current?.status === 'completed' ? 'is-completed' : ''}`}
            onClick={showMenu}
          >
            {current?.status === 'completed'
              ? '✓ OBIETTIVO RAGGIUNTO'
              : current?.day === today
                ? 'OBIETTIVO DI OGGI'
                : 'OBIETTIVO PRECEDENTE'}{' '}
            <span> · {current?.label} · ⋯</span>
          </button>,
          portal
        )}
      <dialog
        ref={dialog}
        className="study-goal-dialog"
        aria-labelledby="study-goal-title"
        onCancel={(event) => {
          event.preventDefault()
          setOpen(false)
        }}
      >
        <header>
          <h2 id="study-goal-title">
            {editing ? 'Fin dove vuoi arrivare?' : 'Obiettivo di oggi'}
          </h2>
          <button
            type="button"
            aria-label="Chiudi obiettivo"
            onClick={() => setOpen(false)}
          >
            ×
          </button>
        </header>
        {current && (
          <p>
            {current.label} · {current.day}
            {current.day !== today && current.status === 'active'
              ? ' · Da riprendere esplicitamente'
              : ''}
          </p>
        )}
        {!aligned && current && (
          <p role="status">
            La dispensa è cambiata o le sezioni non corrispondono in questa
            lingua. Riposiziona l’obiettivo.
          </p>
        )}
        {!editing && current ? (
          <div className="study-goal-menu">
            {current.status === 'active' && current.day !== today && (
              <button
                type="button"
                onClick={() => {
                  const next = {
                    ...current,
                    id: crypto.randomUUID(),
                    day: today
                  }
                  if (
                    save([
                      ...goals.map((item) =>
                        item.id === current.id
                          ? { ...item, status: 'superseded' as const }
                          : item
                      ),
                      next
                    ])
                  )
                    setOpen(false)
                }}
              >
                Riprendi questo obiettivo oggi
              </button>
            )}
            {current.status === 'active' && (
              <button
                type="button"
                onClick={() => {
                  finish('manual')
                }}
              >
                Segna come raggiunto
              </button>
            )}
            {current.status === 'completed' && (
              <button
                type="button"
                onClick={() =>
                  save(
                    goals.map((item) =>
                      item.id === current.id
                        ? {
                            ...item,
                            status: 'active',
                            completedAt: undefined,
                            method: undefined
                          }
                        : item
                    )
                  )
                }
              >
                Annulla completamento
              </button>
            )}
            <button type="button" onClick={() => setEditing(true)}>
              Sposta / imposta un altro obiettivo
            </button>
            <button type="button" onClick={() => setOpen(false)}>
              Lascia così
            </button>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              setTarget()
            }}
          >
            <label>
              Traguardo
              <select
                value={choice}
                onChange={(event) => setChoice(event.target.value)}
              >
                <option value="remaining25">
                  Un ulteriore 25% del testo rimanente
                </option>
                <option value="remaining50">Metà del testo rimanente</option>
                <option value="half">Metà lezione</option>
                <option value="end">Fine lezione</option>
                <option value="paragraph">Fino al paragrafo…</option>
              </select>
            </label>
            {choice === 'paragraph' && (
              <label>
                Paragrafo
                <select
                  value={paragraph}
                  onChange={(event) => setParagraph(Number(event.target.value))}
                >
                  {options.map((item) => (
                    <option
                      value={item.index}
                      disabled={!item.after}
                      key={item.index}
                    >
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p>
              La riga si posiziona alla fine del paragrafo. Le percentuali
              misurano il testo, non l’altezza della pagina.
            </p>
            <button type="submit" className="primary-button">
              Imposta obiettivo
            </button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
        <details className="study-goal-history">
          <summary>
            Storico locale · {reached}/{attempted} raggiunti
          </summary>
          <p>
            Conserviamo gli ultimi 500 obiettivi per lezione e mostriamo qui i
            15 più recenti. I sostituiti sono esclusi dal rapporto.
          </p>
          <ul>
            {goals
              .slice(-15)
              .reverse()
              .map((item) => (
                <li key={item.id}>
                  {item.day} · {item.label} ·{' '}
                  {item.status === 'completed'
                    ? 'Raggiunto'
                    : item.status === 'superseded'
                      ? 'Sostituito'
                      : 'Da raggiungere'}
                </li>
              ))}
          </ul>
        </details>
      </dialog>
    </>
  )
}
