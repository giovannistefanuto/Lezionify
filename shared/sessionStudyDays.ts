import { calendarDayDifference } from './calendarDate'
import type { ExamUnavailable } from './sessione'

/** Days available before the exam, including today and excluding exam day. */
export function sessionStudyDays(
  today: string,
  exam: string,
  blocks: readonly ExamUnavailable[]
): number {
  const total = Math.max(0, calendarDayDifference(today, exam) ?? 0)
  const intervals = blocks
    .filter((block) => block.excludeStudy)
    .map((block) => [
      Math.max(0, calendarDayDifference(today, block.start) ?? 0),
      Math.min(total, (calendarDayDifference(today, block.end) ?? -1) + 1)
    ])
    .filter(([a, b]) => a < b)
    .sort((a, b) => a[0] - b[0])
  let excluded = 0,
    end = 0
  for (const [a, b] of intervals) {
    excluded += Math.max(0, b - Math.max(a, end))
    end = Math.max(end, b)
  }
  return total - excluded
}
