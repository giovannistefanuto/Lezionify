import {
  addCalendarDays,
  calendarDayDifference,
  formatLocalCalendarDate,
  parseLocalCalendarDate
} from '../../shared/calendarDate'

export type StudyTrendRange = '30d' | '2m' | '3m' | '6m' | 'all'
export type StudyTrendMovingAverage = 1 | 3 | 5 | 10

export interface StudyTrendDayInput {
  date: string
  totalSeconds: number
}

export interface StudyTrendPoint {
  date: string
  rawSeconds: number
  rawHours: number
  movingAvgSeconds: number
  movingAvgHours: number
  deltaFromAvgSeconds: number
  isToday: boolean
}

export interface StudyTrendSeries {
  range: StudyTrendRange
  movingAverage: StudyTrendMovingAverage
  startDate: string | null
  endDate: string | null
  points: StudyTrendPoint[]
  totalSeconds: number
  averageDailySeconds: number
  activeDays: number
  peakDay: { date: string; seconds: number } | null
  peakMovingAvg: { date: string; seconds: number } | null
  yMaxHours: number
  yTicks: number[]
  xTickIndices: number[]
  hasAnyData: boolean
}

export interface StudyTrendSessionPreferences {
  range: StudyTrendRange
  movingAverage: StudyTrendMovingAverage
  courseCode: string | null
}

export const STUDY_TREND_RANGES: ReadonlyArray<{
  id: StudyTrendRange
  label: string
  longLabel: string
}> = [
  { id: '30d', label: '30 gg', longLabel: 'Ultimi 30 giorni' },
  { id: '2m', label: '2 mesi', longLabel: 'Ultimi 2 mesi' },
  { id: '3m', label: '3 mesi', longLabel: 'Ultimi 3 mesi' },
  { id: '6m', label: '6 mesi', longLabel: 'Ultimi 6 mesi' },
  { id: 'all', label: 'Tutto', longLabel: 'Dall’inizio' }
]

export const STUDY_TREND_MOVING_AVERAGES: ReadonlyArray<StudyTrendMovingAverage> = [
  1, 3, 5, 10
]

export const DEFAULT_STUDY_TREND_PREFERENCES: StudyTrendSessionPreferences = {
  range: '30d',
  movingAverage: 3,
  courseCode: null
}

// Stato solo in memoria di sessione: persiste nei cambi pagina mentre l'app è aperta
// e si ripristina automaticamente ai valori di default a ogni chiusura e riapertura.
let sessionPreferences: StudyTrendSessionPreferences = {
  ...DEFAULT_STUDY_TREND_PREFERENCES
}

export function getStudyTrendSessionPreferences(): StudyTrendSessionPreferences {
  return { ...sessionPreferences }
}

export function setStudyTrendSessionPreferences(
  next: Partial<StudyTrendSessionPreferences>
): StudyTrendSessionPreferences {
  sessionPreferences = {
    range: next.range ?? sessionPreferences.range,
    movingAverage: next.movingAverage ?? sessionPreferences.movingAverage,
    courseCode:
      next.courseCode !== undefined ? next.courseCode : sessionPreferences.courseCode
  }
  return { ...sessionPreferences }
}

export function resetStudyTrendSessionPreferences(): StudyTrendSessionPreferences {
  sessionPreferences = { ...DEFAULT_STUDY_TREND_PREFERENCES }
  return { ...sessionPreferences }
}

function subtractCalendarMonths(dateStr: string, months: number): string {
  const parsed = parseLocalCalendarDate(dateStr)
  if (!parsed) return dateStr
  const year = parsed.getFullYear()
  const monthIndex = parsed.getMonth() - months
  const day = parsed.getDate()
  const targetYear = year + Math.floor(monthIndex / 12)
  const targetMonth = ((monthIndex % 12) + 12) % 12
  const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate()
  const clampedDay = Math.min(day, lastDayOfTargetMonth)
  return formatLocalCalendarDate(new Date(targetYear, targetMonth, clampedDay))
}

function resolveWindowStart(
  range: StudyTrendRange,
  today: string,
  earliestDate: string
): string {
  switch (range) {
    case '30d':
      return addCalendarDays(today, -29)
    case '2m':
      return subtractCalendarMonths(today, 2)
    case '3m':
      return subtractCalendarMonths(today, 3)
    case '6m':
      return subtractCalendarMonths(today, 6)
    case 'all':
      return earliestDate
  }
}

export function computeYAxisScale(peakHours: number): {
  yMaxHours: number
  yTicks: number[]
} {
  if (!Number.isFinite(peakHours) || peakHours <= 0) {
    return { yMaxHours: 1, yTicks: [0, 0.5, 1] }
  }

  const candidateSteps = [0.25, 0.5, 1, 2, 3, 4, 5, 6]
  let best: { step: number; intervals: number; max: number; score: number } | null = null

  for (const step of candidateSteps) {
    const intervals = Math.ceil(peakHours / step)
    const minIntervals = peakHours < 0.75 ? 2 : 3
    if (intervals < minIntervals || intervals > 5) continue
    const max = Number((intervals * step).toFixed(4))
    const headroomRatio = max / peakHours
    // Preferisce la scala più aderente al valore massimo e, a parità, tacche intere pulite
    const integerBonus = Number.isInteger(step) ? 0 : 0.04
    const score = headroomRatio + integerBonus
    if (!best || score < best.score) {
      best = { step, intervals, max, score }
    }
  }

  if (!best) {
    const step = Math.ceil(peakHours / 4)
    const intervals = Math.max(1, Math.ceil(peakHours / step))
    const max = intervals * step
    best = { step, intervals, max, score: 1 }
  }

  const yTicks: number[] = []
  for (let i = 0; i <= best.intervals; i++) {
    yTicks.push(Number((i * best.step).toFixed(4)))
  }

  return { yMaxHours: best.max, yTicks }
}

export function computeXTickIndices(pointCount: number, maxTicks = 6): number[] {
  if (pointCount <= 0) return []
  if (pointCount === 1) return [0]
  if (pointCount <= maxTicks) {
    return Array.from({ length: pointCount }, (_, index) => index)
  }

  const tickCount = Math.max(2, maxTicks)
  const indices: number[] = []
  for (let i = 0; i < tickCount; i++) {
    const idx = Math.round((i * (pointCount - 1)) / (tickCount - 1))
    if (indices.at(-1) !== idx) indices.push(idx)
  }
  return indices
}

export function buildStudyTrendSeries(
  history: ReadonlyArray<StudyTrendDayInput> | undefined,
  options: {
    range: StudyTrendRange
    movingAverage: StudyTrendMovingAverage
    today?: string
    maxXTicks?: number
  }
): StudyTrendSeries {
  const today =
    options.today && parseLocalCalendarDate(options.today)
      ? options.today
      : formatLocalCalendarDate()
  const { range, movingAverage, maxXTicks = 6 } = options

  const totalsByDate = new Map<string, number>()
  let earliestDate: string | null = null

  for (const item of history ?? []) {
    if (!item || typeof item.date !== 'string') continue
    if (!parseLocalCalendarDate(item.date)) continue
    if (item.date > today) continue
    if (!Number.isFinite(item.totalSeconds) || item.totalSeconds <= 0) continue
    const nextTotal = (totalsByDate.get(item.date) ?? 0) + item.totalSeconds
    totalsByDate.set(item.date, nextTotal)
    if (earliestDate === null || item.date < earliestDate) {
      earliestDate = item.date
    }
  }

  if (!earliestDate) {
    return {
      range,
      movingAverage,
      startDate: null,
      endDate: null,
      points: [],
      totalSeconds: 0,
      averageDailySeconds: 0,
      activeDays: 0,
      peakDay: null,
      peakMovingAvg: null,
      yMaxHours: 1,
      yTicks: [0, 0.5, 1],
      xTickIndices: [],
      hasAnyData: false
    }
  }

  const startDate = resolveWindowStart(range, today, earliestDate)
  const endDate = today
  const spanDays = Math.max(0, calendarDayDifference(startDate, endDate) ?? 0)

  const rawPoints: Array<{
    date: string
    rawSeconds: number
    movingAvgSeconds: number
    isToday: boolean
  }> = []

  let totalSeconds = 0
  let activeDays = 0
  let peakDay: { date: string; seconds: number } | null = null
  let peakMovingAvg: { date: string; seconds: number } | null = null

  for (let offset = 0; offset <= spanDays; offset++) {
    const date = addCalendarDays(startDate, offset)
    const rawSeconds = totalsByDate.get(date) ?? 0
    totalSeconds += rawSeconds
    if (rawSeconds > 0) activeDays++

    if (rawSeconds > 0 && (!peakDay || rawSeconds > peakDay.seconds)) {
      peakDay = { date, seconds: rawSeconds }
    }

    let movingAvgSeconds = 0
    if (date >= earliestDate) {
      const daysSinceFirst = (calendarDayDifference(earliestDate, date) ?? 0) + 1
      const effectiveWindow = Math.min(movingAverage, Math.max(1, daysSinceFirst))
      let windowSum = 0
      for (let back = 0; back < effectiveWindow; back++) {
        const lookupDate = back === 0 ? date : addCalendarDays(date, -back)
        windowSum += totalsByDate.get(lookupDate) ?? 0
      }
      movingAvgSeconds = Math.round(windowSum / effectiveWindow)
    }

    if (
      movingAvgSeconds > 0 &&
      (!peakMovingAvg || movingAvgSeconds > peakMovingAvg.seconds)
    ) {
      peakMovingAvg = { date, seconds: movingAvgSeconds }
    }

    rawPoints.push({
      date,
      rawSeconds,
      movingAvgSeconds,
      isToday: date === today
    })
  }

  const averageDailySeconds =
    rawPoints.length > 0 ? Math.round(totalSeconds / rawPoints.length) : 0

  const points: StudyTrendPoint[] = rawPoints.map((point) => ({
    date: point.date,
    rawSeconds: point.rawSeconds,
    rawHours: point.rawSeconds / 3600,
    movingAvgSeconds: point.movingAvgSeconds,
    movingAvgHours: point.movingAvgSeconds / 3600,
    deltaFromAvgSeconds: point.rawSeconds - averageDailySeconds,
    isToday: point.isToday
  }))

  const peakSeconds = Math.max(peakDay?.seconds ?? 0, peakMovingAvg?.seconds ?? 0)
  const { yMaxHours, yTicks } = computeYAxisScale(peakSeconds / 3600)
  const xTickIndices = computeXTickIndices(points.length, maxXTicks)

  return {
    range,
    movingAverage,
    startDate,
    endDate,
    points,
    totalSeconds,
    averageDailySeconds,
    activeDays,
    peakDay,
    peakMovingAvg,
    yMaxHours,
    yTicks,
    xTickIndices,
    hasAnyData: true
  }
}

export function formatTrendDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 min'
  const totalMinutes = Math.round(seconds / 60)
  if (totalMinutes <= 0) return '< 1 min'
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes} min`
  return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`
}

export function formatTrendSignedDelta(deltaSeconds: number): string {
  if (!Number.isFinite(deltaSeconds) || Math.abs(deltaSeconds) < 30) {
    return 'in linea'
  }
  const sign = deltaSeconds > 0 ? '+' : '−'
  return `${sign}${formatTrendDuration(Math.abs(deltaSeconds))}`
}

export function formatYAxisTick(hours: number): string {
  if (hours <= 0) return '0h'
  if (hours < 1) return `${Math.round(hours * 60)}m`
  if (Number.isInteger(hours)) return `${hours}h`
  const wholeHours = Math.floor(hours)
  const mins = Math.round((hours - wholeHours) * 60)
  return mins > 0 ? `${wholeHours}h ${mins}m` : `${wholeHours}h`
}

export function formatTrendShortDate(dateStr: string, includeYear = false): string {
  const date = parseLocalCalendarDate(dateStr)
  if (!date) return dateStr
  return date.toLocaleDateString('it-IT', {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: '2-digit' as const } : {})
  })
}

export function formatTrendFullDate(dateStr: string): string {
  const date = parseLocalCalendarDate(dateStr)
  if (!date) return dateStr
  const formatted = date.toLocaleDateString('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}
