import type { ExamUnavailable } from '../../../shared/sessione'
import { sessionStudyDays } from '../../../shared/sessionStudyDays'
import { Fragment, useId, useMemo, useState, type ReactNode } from 'react'
import { previousExamStudyDays, weekEventSegments } from './sessionCalendarSummary'
import { calendarDayDifference, parseLocalCalendarDate } from '../../../shared/calendarDate'
import { getSessionWeekRows, getSessionWindow, shiftSessionMonth } from './sessionCalendarDates'
import './sessione.css'

export interface CalendarExam {
  id: string
  date: string
  course: string
  code: string
  label: string
  color?: string
  status: 'chosen' | 'alternative' | 'taken'
  pending?: boolean
  draggable?: boolean
  stepId?: string
}

const examStatuses = { chosen: 'Scelto', alternative: 'Alternativa', taken: 'Sostenuto' }
const weekdays = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']
const monthName = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' })
const fullDate = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
const shortDate = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' })

function format(date: string, formatter: Intl.DateTimeFormat) {
  return formatter.format(parseLocalCalendarDate(date)!)
}

function compactCourseCode(code: string) {
  if (code.length <= 6) return code
  const words = code.trim().split(/\s+/)
  return (words.length === 1 ? Array.from(code) : words.map(word => Array.from(word)[0])).slice(0, 6).join('')
}

interface Props {
  unavailable?: readonly ExamUnavailable[]
  onDayOff?: (date: string) => void
  onUnavailable?: () => void
  today: string
  initialMonth: string
  exams: readonly CalendarExam[]
  onExam: (id: string) => void
  onMove: (from: string, to: string) => void
  header: ReactNode
}

export function SessionCalendar({ today, initialMonth, exams, onExam, onMove, header, unavailable = [], onDayOff, onUnavailable }: Props) {
  const [anchor, setAnchor] = useState(initialMonth)
  const [dragged, setDragged] = useState<CalendarExam>()
  const noteTitle = useId()
  const { months, earlier, later } = getSessionWindow(anchor, exams.map(exam => exam.date))
  const byDay = useMemo(() => {
    const days = new Map<string, CalendarExam[]>()
    for (const exam of exams) {
      const current = days.get(exam.date)
      if (current) current.push(exam)
      else days.set(exam.date, [exam])
    }
    return days
  }, [exams])
  const countdown = exams.filter(exam => exam.pending || (exam.status === 'chosen' && exam.date >= today))
    .sort((left, right) => left.date.localeCompare(right.date))
  const isDropTarget = (exam: CalendarExam) => Boolean(dragged?.stepId &&
    dragged.stepId === exam.stepId && exam.status === 'alternative' && exam.date >= today)

  return <div className="session-layout">
    <div className="session-main">
      {header}
      <div className="session-calendar-nav">
        <button type="button" onClick={() => setAnchor(shiftSessionMonth(anchor, -1))} aria-label="Mese precedente">‹</button>
        <button type="button" onClick={() => setAnchor(shiftSessionMonth(anchor, 1))} aria-label="Mese successivo">›</button>
        <button type="button" className="session-today" onClick={() => setAnchor(today)}>
          Oggi è <time dateTime={today}>{format(today, fullDate)}</time>
        </button>
      </div>
      {(earlier || later) && <div className="session-outside">
        {earlier && <button type="button" onClick={() => setAnchor(earlier)}>← Appelli a {format(earlier, monthName)}</button>}
        {later && <button type="button" onClick={() => setAnchor(later)}>Appelli a {format(later, monthName)} →</button>}
      </div>}
      <div className="session-months">
        {months.map(month => <table className="session-month" key={month}>
          <caption>{format(month, monthName)}</caption>
          <thead><tr>{weekdays.map(day => <th key={day} scope="col" aria-label={day}>{day.slice(0, 2)}</th>)}</tr></thead>
          <tbody>{getSessionWeekRows(month).map((week, index) => <Fragment key={index}><tr>{week.map((date, column) =>
            <td key={column} className={date && date < today ? 'session-day-past' : undefined}>
              {date && <>
                <time dateTime={date} aria-current={date === today ? 'date' : undefined}>{onDayOff ? <button className="session-day-number" type="button" aria-label={`Giorno libero: ${format(date, fullDate)}`} onClick={() => onDayOff(date)}>{Number(date.slice(-2))}</button> : Number(date.slice(-2))}</time>
                {byDay.get(date)?.map(exam => <button className="session-exam" data-status={exam.status} key={exam.id}
                  type="button" onClick={() => onExam(exam.id)}
                  draggable={Boolean(exam.draggable)}
                  data-drop-target={isDropTarget(exam) || undefined}
                  onDragStart={event => {
                    if (!exam.draggable) return
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('application/x-lezionify-appointment', exam.id)
                    setDragged(exam)
                  }}
                  onDragEnd={() => setDragged(undefined)}
                  onDragOver={event => {
                    if (!isDropTarget(exam)) return
                    event.preventDefault()
                    event.dataTransfer.dropEffect = 'move'
                  }}
                  onDrop={event => {
                    event.preventDefault()
                    if (dragged && isDropTarget(exam)) onMove(dragged.id, exam.id)
                    setDragged(undefined)
                  }}
                  aria-label={`${exam.course}, ${exam.label}, ${format(date, fullDate)}, ${examStatuses[exam.status]}`}>
                  {exam.status === 'alternative' && <span aria-hidden="true">○ </span>}
                  {exam.status === 'taken' && <span aria-hidden="true">✓ </span>}
                  {exam.color && <i className="session-course-dot" style={{ backgroundColor: exam.color }} aria-hidden="true" />}
                  {compactCourseCode(exam.code)}
                </button>)}
              </>}
            </td>
          )}</tr>{weekEventSegments(week, unavailable).length > 0 && <tr className="session-events-row"><td colSpan={7}>
            <div className="session-event-lanes">
              {weekEventSegments(week, unavailable).map(segment => <button type="button" key={segment.block.id}
                className={`session-event-bar${segment.block.excludeStudy ? ' session-day-off' : ''}`}
                data-continues-before={segment.continuesBefore || undefined} data-continues-after={segment.continuesAfter || undefined}
                style={{ gridColumn: `${segment.first + 1} / ${segment.last + 2}` }}
                title={`${segment.block.label || 'Impegno'} · ${format(segment.block.start, shortDate)} – ${format(segment.block.end, shortDate)}`}
                aria-label={`${segment.block.label || 'Impegno'}, dal ${format(segment.block.start, fullDate)} al ${format(segment.block.end, fullDate)}${segment.block.excludeStudy ? ', senza studio' : ''}`}
                onClick={() => segment.block.excludeStudy ? onDayOff?.(segment.block.start) : onUnavailable?.()}>
                {segment.continuesBefore && <span aria-hidden="true">← </span>}{segment.block.label || (segment.block.excludeStudy ? 'Giorno libero' : 'Impegno')}{segment.continuesAfter && <span aria-hidden="true"> →</span>}
              </button>)}
            </div>
          </td></tr>}</Fragment>)}</tbody>
        </table>)}
      </div>
      <ul className="session-legend" aria-label="Legenda">
        <li><span className="session-legend-chosen" aria-hidden="true" /> Scelto</li>
        <li><span className="session-legend-alternative" aria-hidden="true" /> Alternativa</li>
        <li><span aria-hidden="true">✓</span> Sostenuto</li>
        <li><span className="session-legend-off" aria-hidden="true" /> Senza studio</li>
      </ul>
      {unavailable.some(block => block.excludeStudy) && <ul className="session-off-summary" aria-label="Giorni senza studio">
        {unavailable.filter(block => block.excludeStudy).map(block => <li key={block.id}><button type="button" onClick={() => onDayOff?.(block.start)}><span aria-hidden="true">× </span>{block.label || 'Giorno libero'} · {format(block.start, shortDate)}{block.start !== block.end ? ` – ${format(block.end, shortDate)}` : ''}</button></li>)}
      </ul>}
    </div>
    <aside className="session-note" aria-labelledby={noteTitle}>
      <h3 id={noteTitle}>Prossimi esami</h3>
      {countdown.length ? <table><tbody>
        {countdown.map(exam => {
          const days = sessionStudyDays(today, exam.date, unavailable)
          const calendarDays = calendarDayDifference(today, exam.date)
          const afterPrevious = !exam.pending && (calendarDays ?? 0) > 0 ? previousExamStudyDays(today, exam, exams, unavailable) : null
          return <tr key={exam.id}>
            <th scope="row"><button type="button" onClick={() => onExam(exam.id)}>{exam.course}
              <small>{exam.label} · <time dateTime={exam.date}>{format(exam.date, shortDate)}</time></small>
            </button></th>
            <td>{exam.pending ? 'In attesa di esito' : calendarDays === 0 ? 'Oggi' : `${days} ${days === 1 ? 'giorno utile' : 'giorni utili'}`}
              {afterPrevious && <small className="session-after-exam">({afterPrevious.days} dopo {afterPrevious.courses.join(' e ')})</small>}
            </td>
          </tr>
        })}
      </tbody></table> : <p>Nessuna prova in programma.</p>}
    </aside>
  </div>
}
