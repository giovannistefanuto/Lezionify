import type { ExamUnavailable } from '../../../shared/sessione'
import { formatLocalCalendarDate, parseLocalCalendarDate } from '../../../shared/calendarDate'
import { sessionStudyDays } from '../../../shared/sessionStudyDays'

/** One continuous segment per visible week, clipped at month and week boundaries. */
export function weekEventSegments(week: readonly (string | null)[], blocks: readonly ExamUnavailable[]) {
  return blocks.flatMap(block => {
    const columns = week.flatMap((date, index) => date && block.start <= date && date <= block.end ? [index] : [])
    if (!columns.length) return []
    const first = columns[0], last = columns[columns.length - 1]
    return [{ block, first, last, continuesBefore: block.start < week[first]!, continuesAfter: block.end > week[last]! }]
  }).sort((a, b) => a.first - b.first || a.block.start.localeCompare(b.block.start) || a.block.id.localeCompare(b.block.id))
}

interface ExamDate { date: string; course: string; status: string; pending?: boolean }

/** Entire useful days after the previous selected exam; never count its own day. */
export function previousExamStudyDays(today: string, exam: ExamDate, exams: readonly ExamDate[], blocks: readonly ExamUnavailable[]) {
  const previous = exams.filter(item => item.status !== 'alternative' && !item.pending && item.date >= today && item.date < exam.date)
    .sort((a, b) => b.date.localeCompare(a.date))
  if (!previous.length) return null
  const date = previous[0].date
  const day = parseLocalCalendarDate(date)!
  const start = formatLocalCalendarDate(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1))
  return { days: sessionStudyDays(start, exam.date, blocks), courses: [...new Set(previous.filter(item => item.date === date).map(item => item.course))] }
}
