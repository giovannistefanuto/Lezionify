import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { StudyAnalytics } from '../../shared/archive'
import {
  buildStudyTrendSeries,
  formatTrendDuration,
  formatTrendFullDate,
  formatTrendShortDate,
  formatTrendSignedDelta,
  formatYAxisTick,
  getStudyTrendSessionPreferences,
  setStudyTrendSessionPreferences,
  STUDY_TREND_MOVING_AVERAGES,
  STUDY_TREND_RANGES,
  type StudyTrendMovingAverage,
  type StudyTrendRange
} from '../utils/studyTrendChart'
import './studyTrendChart.css'

interface StudyTrendChartProps {
  analytics: StudyAnalytics | null
  courses: string[]
  archivedCourseCodes?: string[]
  courseColors?: Record<string, string | undefined>
  today?: string
  onSelectDay?: (date: string, courseCode: string | null) => void
}

const CHART_HEIGHT_DESKTOP = 244
const CHART_HEIGHT_COMPACT = 204
const FALLBACK_WIDTH = 760

export function StudyTrendChart({
  analytics,
  courses,
  archivedCourseCodes,
  courseColors,
  today,
  onSelectDay
}: StudyTrendChartProps) {
  const initialPrefs = getStudyTrendSessionPreferences()
  const [range, setRange] = useState<StudyTrendRange>(initialPrefs.range)
  const [movingAverage, setMovingAverage] = useState<StudyTrendMovingAverage>(
    initialPrefs.movingAverage
  )
  const [selectedCourse, setSelectedCourse] = useState<string | null>(
    initialPrefs.courseCode
  )
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [containerWidth, setContainerWidth] = useState<number>(FALLBACK_WIDTH)
  const [canvasWrapEl, setCanvasWrapEl] = useState<HTMLDivElement | null>(null)

  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const rawGradientId = useId()
  const gradientId = `study-trend-area-${rawGradientId.replace(/[^a-zA-Z0-9_-]/g, '')}`

  const availableCourses = useMemo(() => {
    const archived = new Set(archivedCourseCodes ?? [])
    const names = new Set<string>()
    for (const course of courses) {
      if (!course || course === 'NON ASSEGNATO' || archived.has(course)) continue
      names.add(course)
    }
    if (analytics?.dailyCourseHistory) {
      for (const course of Object.keys(analytics.dailyCourseHistory)) {
        if (!course || archived.has(course)) continue
        names.add(course)
      }
    }
    return [...names].sort((a, b) => a.localeCompare(b, 'it'))
  }, [courses, archivedCourseCodes, analytics?.dailyCourseHistory])

  // Se il corso salvato in sessione non è più tra i corsi attivi, torna a "Tutti i corsi"
  const effectiveCourse =
    selectedCourse && availableCourses.includes(selectedCourse)
      ? selectedCourse
      : null

  useEffect(() => {
    if (selectedCourse && !availableCourses.includes(selectedCourse)) {
      setSelectedCourse(null)
      setStudyTrendSessionPreferences({ courseCode: null })
    }
  }, [selectedCourse, availableCourses])

  // Callback ref: aggancia ResizeObserver ogni volta che il canvas monta nel DOM
  useEffect(() => {
    if (!canvasWrapEl) return
    const updateWidth = () => {
      const measured = Math.floor(canvasWrapEl.getBoundingClientRect().width)
      if (measured > 0) setContainerWidth(Math.max(260, measured))
    }
    updateWidth()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateWidth)
    observer.observe(canvasWrapEl)
    return () => observer.disconnect()
  }, [canvasWrapEl])

  const handleRangeChange = (nextRange: StudyTrendRange) => {
    setRange(nextRange)
    setActiveIndex(null)
    setStudyTrendSessionPreferences({ range: nextRange })
  }

  const handleMovingAverageChange = (nextMa: StudyTrendMovingAverage) => {
    setMovingAverage(nextMa)
    setStudyTrendSessionPreferences({ movingAverage: nextMa })
  }

  const handleCourseChange = (nextCourse: string | null) => {
    setSelectedCourse(nextCourse)
    setActiveIndex(null)
    setStudyTrendSessionPreferences({ courseCode: nextCourse })
  }

  const sourceHistory = useMemo(() => {
    if (!analytics) return undefined
    if (effectiveCourse) {
      return analytics.dailyCourseHistory?.[effectiveCourse] ?? []
    }
    return analytics.dailyHistory ?? []
  }, [analytics, effectiveCourse])

  const isCompact = containerWidth < 540
  const baseMaxXTicks = containerWidth < 430 ? 4 : containerWidth < 700 ? 5 : 7

  const series = useMemo(() => {
    const firstPass = buildStudyTrendSeries(sourceHistory, {
      range,
      movingAverage,
      today,
      maxXTicks: baseMaxXTicks
    })
    const spansYears = Boolean(
      firstPass.startDate &&
        firstPass.endDate &&
        firstPass.startDate.slice(0, 4) !== firstPass.endDate.slice(0, 4)
    )
    if (!spansYears || baseMaxXTicks <= 4) return firstPass
    return buildStudyTrendSeries(sourceHistory, {
      range,
      movingAverage,
      today,
      maxXTicks: baseMaxXTicks - 1
    })
  }, [sourceHistory, range, movingAverage, today, baseMaxXTicks])

  const yTickLabels = series.yTicks.map(formatYAxisTick)
  const maxYTickChars = yTickLabels.reduce((max, label) => Math.max(max, label.length), 2)
  const padLeft = maxYTickChars <= 3 ? 34 : maxYTickChars <= 4 ? 42 : 54
  const padRight = 22
  const padTop = 18
  const padBottom = 30
  const chartHeight = isCompact ? CHART_HEIGHT_COMPACT : CHART_HEIGHT_DESKTOP
  const plotWidth = Math.max(120, containerWidth - padLeft - padRight)
  const plotHeight = Math.max(90, chartHeight - padTop - padBottom)

  const pointCount = series.points.length
  const xForIndex = (index: number): number => {
    if (pointCount <= 1) return padLeft + plotWidth / 2
    return padLeft + (index / (pointCount - 1)) * plotWidth
  }
  const yForHours = (hours: number): number => {
    const ratio = series.yMaxHours > 0 ? Math.min(1, Math.max(0, hours / series.yMaxHours)) : 0
    return padTop + plotHeight * (1 - ratio)
  }

  const primaryHoursOf = (point: (typeof series.points)[number]) =>
    movingAverage === 1 ? point.rawHours : point.movingAvgHours

  const primaryPolyline = series.points
    .map(
      (point, index) =>
        `${xForIndex(index).toFixed(2)},${yForHours(primaryHoursOf(point)).toFixed(2)}`
    )
    .join(' ')

  const primaryAreaPath =
    series.points.length < 2
      ? ''
      : `${series.points
          .map(
            (point, index) =>
              `${index === 0 ? 'M' : 'L'}${xForIndex(index).toFixed(2)},${yForHours(primaryHoursOf(point)).toFixed(2)}`
          )
          .join(' ')} L${xForIndex(series.points.length - 1).toFixed(2)},${(padTop + plotHeight).toFixed(2)} L${xForIndex(0).toFixed(2)},${(padTop + plotHeight).toFixed(2)} Z`

  const rawBackdropPolyline =
    movingAverage === 1 || series.points.length < 2
      ? ''
      : series.points
          .map(
            (point, index) =>
              `${xForIndex(index).toFixed(2)},${yForHours(point.rawHours).toFixed(2)}`
          )
          .join(' ')

  const spansMultipleYears = Boolean(
    series.startDate &&
      series.endDate &&
      series.startDate.slice(0, 4) !== series.endDate.slice(0, 4)
  )

  const periodSubtitle = useMemo(() => {
    if (!series.startDate || !series.endDate) {
      return effectiveCourse
        ? `Nessuno studio registrato per ${effectiveCourse}`
        : 'Nessuno studio registrato finora'
    }
    const fromLabel = formatTrendShortDate(series.startDate, spansMultipleYears)
    const toLabel = formatTrendShortDate(series.endDate, true)
    const daysLabel =
      series.points.length === 1 ? '1 giorno' : `${series.points.length} giorni`
    const maLabel =
      movingAverage === 1 ? 'Valori giornalieri' : `Media mobile ${movingAverage} gg`
    return `${fromLabel} – ${toLabel} · ${daysLabel} · ${maLabel}`
  }, [series, spansMultipleYears, movingAverage, effectiveCourse])

  const peakPointIndex = useMemo(() => {
    if (!series.points.length) return -1
    const targetDate =
      movingAverage === 1 ? series.peakDay?.date : series.peakMovingAvg?.date
    if (!targetDate) return -1
    return series.points.findIndex((p) => p.date === targetDate)
  }, [series, movingAverage])

  const activePoint =
    activeIndex !== null && activeIndex >= 0 && activeIndex < series.points.length
      ? series.points[activeIndex]
      : null

  const activeX = activeIndex !== null ? xForIndex(activeIndex) : 0
  const activePrimaryHours = activePoint ? primaryHoursOf(activePoint) : 0
  const activePrimaryY = activePoint ? yForHours(activePrimaryHours) : 0
  const activeRawY = activePoint ? yForHours(activePoint.rawHours) : 0
  const showRawActiveDot =
    Boolean(activePoint) &&
    movingAverage > 1 &&
    Math.abs(activeRawY - activePrimaryY) >= 7

  // Posizionamento intelligente della pillola "Media ..." lontano dalla curva
  const averageHours = series.averageDailySeconds / 3600
  const averageLineY = averageHours > 0 ? yForHours(averageHours) : null
  const avgLabelText = `Media ${formatTrendDuration(series.averageDailySeconds)}`
  const avgPillWidth = Math.max(76, avgLabelText.length * 6.4 + 14)
  const avgPillHeight = 18

  let avgPillX = padLeft + plotWidth - avgPillWidth - 4
  let avgPillY = averageLineY !== null ? averageLineY - avgPillHeight - 4 : padTop
  if (averageLineY !== null && series.points.length > 0) {
    const sampleCount = Math.max(2, Math.min(5, Math.ceil(series.points.length * 0.16)))
    const leftSlice = series.points.slice(0, sampleCount)
    const rightSlice = series.points.slice(-sampleCount)
    const minDist = (slice: typeof series.points) =>
      slice.reduce(
        (min, p) => Math.min(min, Math.abs(yForHours(primaryHoursOf(p)) - averageLineY)),
        Infinity
      )
    const placeOnLeft = minDist(leftSlice) > minDist(rightSlice) + 12
    avgPillX = placeOnLeft ? padLeft + 6 : padLeft + plotWidth - avgPillWidth - 4

    const edgeSlice = placeOnLeft ? leftSlice : rightSlice
    const avgEdgeY =
      edgeSlice.reduce((sum, p) => sum + yForHours(primaryHoursOf(p)), 0) /
      edgeSlice.length
    const preferAbove = avgEdgeY >= averageLineY
    const aboveY = averageLineY - avgPillHeight - 4
    const belowY = averageLineY + 5
    if (preferAbove) {
      avgPillY = aboveY >= padTop - 2 ? aboveY : belowY
    } else {
      avgPillY = belowY + avgPillHeight <= padTop + plotHeight - 2 ? belowY : aboveY
    }
    avgPillY = Math.max(padTop - 2, Math.min(avgPillY, padTop + plotHeight - avgPillHeight - 2))
  }

  const indexFromClientX = (clientX: number, svgEl: SVGElement): number | null => {
    if (pointCount === 0) return null
    const rect = svgEl.getBoundingClientRect()
    if (rect.width <= 0) return null
    const scaleX = containerWidth / rect.width
    const svgX = (clientX - rect.left) * scaleX
    if (pointCount === 1) return 0
    const clamped = Math.min(Math.max(svgX - padLeft, 0), plotWidth)
    const ratio = clamped / plotWidth
    const nearest = Math.round(ratio * (pointCount - 1))
    return Math.min(pointCount - 1, Math.max(0, nearest))
  }

  const updateIndexFromClientX = (clientX: number, svgEl: SVGElement) => {
    const idx = indexFromClientX(clientX, svgEl)
    if (idx !== null) setActiveIndex(idx)
  }

  const handleSvgKeyDown = (event: React.KeyboardEvent<SVGSVGElement>) => {
    if (pointCount === 0) return
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      setActiveIndex((current) =>
        current === null ? pointCount - 1 : Math.min(pointCount - 1, current + 1)
      )
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      setActiveIndex((current) =>
        current === null ? pointCount - 1 : Math.max(0, current - 1)
      )
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActiveIndex(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActiveIndex(pointCount - 1)
    } else if (event.key === 'Escape') {
      setActiveIndex(null)
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (activePoint && onSelectDay) {
        event.preventDefault()
        onSelectDay(activePoint.date, effectiveCourse)
      }
    }
  }

  const handlePlotClick = (event: React.MouseEvent<SVGRectElement>) => {
    if (!onSelectDay) return
    const clickedIdx = indexFromClientX(
      event.clientX,
      event.currentTarget.ownerSVGElement ?? event.currentTarget
    )
    const targetPoint =
      clickedIdx !== null ? series.points[clickedIdx] : activePoint
    if (targetPoint) {
      if (clickedIdx !== null) setActiveIndex(clickedIdx)
      onSelectDay(targetPoint.date, effectiveCourse)
    }
  }

  const courseAccent = effectiveCourse ? courseColors?.[effectiveCourse] : undefined
  const todayPoint = series.points.at(-1)
  const rangeLongLabel =
    STUDY_TREND_RANGES.find((item) => item.id === range)?.longLabel ?? ''

  // Posizionamento tooltip puro senza transform: mai fuori dai bordi orizzontali o verticali
  const measuredTipW = tooltipRef.current?.offsetWidth || (isCompact ? 196 : 224)
  const measuredTipH = tooltipRef.current?.offsetHeight || (movingAverage > 1 ? 148 : 126)
  const tooltipOnLeft = activeX > padLeft + plotWidth * 0.56
  const rawTooltipLeft = tooltipOnLeft ? activeX - 14 - measuredTipW : activeX + 14
  const tooltipLeft = Math.min(
    Math.max(8, rawTooltipLeft),
    Math.max(8, containerWidth - measuredTipW - 8)
  )
  const tooltipTop = Math.max(
    6,
    Math.min(activePrimaryY - measuredTipH / 2, Math.max(6, chartHeight - measuredTipH - 6))
  )

  return (
    <section
      className="chart-card study-trend-card"
      aria-labelledby="study-trend-title"
    >
      <div className="study-trend-header">
        <div className="study-trend-heading">
          <div className="study-trend-title-row">
            <h3 id="study-trend-title">Andamento dello studio</h3>
            {effectiveCourse && (
              <span
                className={`study-trend-course-pill ${courseAccent ? 'has-course-accent' : ''}`}
                style={
                  courseAccent
                    ? ({ '--course-accent': courseAccent } as React.CSSProperties)
                    : undefined
                }
              >
                <span
                  className="study-trend-course-dot"
                  aria-hidden="true"
                />
                {effectiveCourse}
              </span>
            )}
          </div>
          <p className="study-trend-subtitle">{periodSubtitle}</p>
        </div>

        <div className="study-trend-course-filter">
          <label className="study-trend-select-label">
            <span>Corso</span>
            <select
              className="study-trend-select"
              aria-label="Filtra andamento studio per corso"
              value={effectiveCourse ?? ''}
              onChange={(event) =>
                handleCourseChange(event.target.value ? event.target.value : null)
              }
            >
              <option value="">Tutti i corsi attivi</option>
              {availableCourses.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="study-trend-toolbar">
        <div className="study-trend-control-group">
          <span className="study-trend-control-label study-trend-range-label" id="study-trend-range-label">
            Periodo
          </span>
          <div
            className="study-trend-segmented"
            role="group"
            aria-labelledby="study-trend-range-label"
          >
            {STUDY_TREND_RANGES.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`study-trend-pill ${range === option.id ? 'is-active' : ''}`}
                aria-pressed={range === option.id}
                onClick={() => handleRangeChange(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="study-trend-control-group study-trend-ma-wrap">
          <span className="study-trend-control-label" id="study-trend-ma-label">
            Media mobile
          </span>
          <div
            className="study-trend-segmented"
            role="group"
            aria-labelledby="study-trend-ma-label"
          >
            {STUDY_TREND_MOVING_AVERAGES.map((days) => (
              <button
                key={days}
                type="button"
                className={`study-trend-pill ${movingAverage === days ? 'is-active' : ''}`}
                aria-pressed={movingAverage === days}
                onClick={() => handleMovingAverageChange(days)}
                title={
                  days === 1
                    ? 'Valore giornaliero senza media mobile'
                    : `Media mobile sugli ultimi ${days} giorni`
                }
              >
                {days} gg
              </button>
            ))}
          </div>
        </div>
      </div>

      {!analytics ? (
        <div className="study-trend-empty" role="status">
          Caricamento storico dello studio…
        </div>
      ) : !series.hasAnyData ? (
        <div className="study-trend-empty">
          <p>
            {effectiveCourse
              ? `Nessuna sessione di studio registrata per ${effectiveCourse}.`
              : 'Avvia una sessione in Focus o aggiungi studio offline per vedere l’andamento nel tempo.'}
          </p>
          {effectiveCourse && (
            <button
              type="button"
              className="secondary-button small"
              onClick={() => handleCourseChange(null)}
            >
              Mostra tutti i corsi
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="study-trend-kpis" aria-label="Riepilogo del periodo selezionato">
            <div className="study-trend-kpi">
              <span className="study-trend-kpi-label">Totale · {rangeLongLabel}</span>
              <strong className="study-trend-kpi-value">
                {formatTrendDuration(series.totalSeconds)}
              </strong>
              <small className="study-trend-kpi-meta">
                {series.activeDays} / {series.points.length}{' '}
                {series.points.length === 1 ? 'giorno attivo' : 'giorni attivi'}
              </small>
            </div>

            <div className="study-trend-kpi">
              <span className="study-trend-kpi-label">Media giornaliera</span>
              <strong className="study-trend-kpi-value">
                {formatTrendDuration(series.averageDailySeconds)}
                <span className="study-trend-kpi-unit"> / gg</span>
              </strong>
              <small className="study-trend-kpi-meta">
                Su tutti i giorni della finestra
              </small>
            </div>

            <div className="study-trend-kpi">
              <span className="study-trend-kpi-label">Picco giornaliero</span>
              <strong className="study-trend-kpi-value">
                {series.peakDay ? formatTrendDuration(series.peakDay.seconds) : '—'}
              </strong>
              <small className="study-trend-kpi-meta">
                {series.peakDay
                  ? formatTrendShortDate(series.peakDay.date, spansMultipleYears)
                  : 'Nessun picco nel periodo'}
              </small>
            </div>

            <div className="study-trend-kpi">
              <span className="study-trend-kpi-label">
                {movingAverage > 1
                  ? `Picco media ${movingAverage} gg`
                  : 'Studio oggi'}
              </span>
              <strong className="study-trend-kpi-value">
                {movingAverage > 1
                  ? series.peakMovingAvg
                    ? formatTrendDuration(series.peakMovingAvg.seconds)
                    : '—'
                  : formatTrendDuration(todayPoint?.rawSeconds ?? 0)}
              </strong>
              <small className="study-trend-kpi-meta">
                {movingAverage > 1
                  ? series.peakMovingAvg
                    ? formatTrendShortDate(
                        series.peakMovingAvg.date,
                        spansMultipleYears
                      )
                    : 'Nessuna media attiva'
                  : todayPoint
                    ? formatTrendShortDate(todayPoint.date)
                    : ''}
              </small>
            </div>
          </div>

          <div className="study-trend-canvas-wrap" ref={setCanvasWrapEl}>
            {series.totalSeconds === 0 && range !== 'all' && (
              <div className="study-trend-window-empty" role="status">
                <span>Nessuno studio registrato in questo intervallo.</span>
                <button
                  type="button"
                  className="secondary-button small"
                  onClick={() => handleRangeChange('all')}
                >
                  Mostra tutto lo storico
                </button>
              </div>
            )}

            <svg
              className="study-trend-svg"
              width={containerWidth}
              height={chartHeight}
              viewBox={`0 0 ${containerWidth} ${chartHeight}`}
              role="img"
              tabIndex={0}
              aria-label={`Grafico andamento studio: ${periodSubtitle}. Totale ${formatTrendDuration(series.totalSeconds)}, media giornaliera ${formatTrendDuration(series.averageDailySeconds)}. Usa le frecce per esplorare i giorni.`}
              onKeyDown={handleSvgKeyDown}
              onBlur={() => setActiveIndex(null)}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    className="study-trend-area-stop-top"
                  />
                  <stop
                    offset="100%"
                    className="study-trend-area-stop-bottom"
                  />
                </linearGradient>
              </defs>

              {/* Griglia orizzontale e asse Y (ore) */}
              {series.yTicks.map((tick, tickIdx) => {
                const y = yForHours(tick)
                const isZero = tick === 0
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      x2={padLeft + plotWidth}
                      y1={y}
                      y2={y}
                      className={
                        isZero
                          ? 'study-trend-axis-baseline'
                          : 'study-trend-gridline'
                      }
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="study-trend-axis-label"
                    >
                      {yTickLabels[tickIdx]}
                    </text>
                  </g>
                )
              })}

              {/* Linea tratteggiata media del periodo (sotto le curve) */}
              {averageLineY !== null && (
                <line
                  x1={padLeft}
                  x2={padLeft + plotWidth}
                  y1={averageLineY}
                  y2={averageLineY}
                  className="study-trend-avg-line"
                  aria-hidden="true"
                />
              )}

              {/* Area sfumata sotto la curva primaria */}
              {primaryAreaPath && (
                <path
                  d={primaryAreaPath}
                  fill={`url(#${gradientId})`}
                  className="study-trend-area"
                />
              )}

              {/* Traccia leggera dei valori giornalieri grezzi quando media mobile > 1 */}
              {rawBackdropPolyline && (
                <polyline
                  points={rawBackdropPolyline}
                  fill="none"
                  className="study-trend-raw-line"
                />
              )}

              {/* Curva principale (giornaliera per 1 gg, media mobile per 3/5/10 gg) */}
              {series.points.length > 1 ? (
                <polyline
                  points={primaryPolyline}
                  fill="none"
                  className="study-trend-main-line"
                />
              ) : series.points.length === 1 ? (
                <circle
                  cx={xForIndex(0)}
                  cy={yForHours(primaryHoursOf(series.points[0]))}
                  r={5}
                  className="study-trend-single-dot"
                />
              ) : null}

              {/* Marcatore discreto sul picco visibile (nascosto durante hover) */}
              {peakPointIndex >= 0 && !activePoint && (
                <circle
                  cx={xForIndex(peakPointIndex)}
                  cy={yForHours(primaryHoursOf(series.points[peakPointIndex]))}
                  r={3.5}
                  className="study-trend-peak-dot"
                />
              )}

              {/* Pillola coprente "Media ..." sopra le curve, mai attraversata dalle linee */}
              {averageLineY !== null && (
                <g className="study-trend-avg-badge" aria-hidden="true">
                  <rect
                    x={avgPillX}
                    y={avgPillY}
                    width={avgPillWidth}
                    height={avgPillHeight}
                    rx={5}
                    className="study-trend-avg-pill-bg"
                  />
                  <text
                    x={avgPillX + avgPillWidth / 2}
                    y={avgPillY + 12.5}
                    textAnchor="middle"
                    className="study-trend-avg-tag"
                  >
                    {avgLabelText}
                  </text>
                </g>
              )}

              {/* Etichette asse X (giorni) */}
              {series.xTickIndices.map((idx, tickPos) => {
                const point = series.points[idx]
                if (!point) return null
                const x = xForIndex(idx)
                const isFirst = tickPos === 0
                const isLast = tickPos === series.xTickIndices.length - 1
                const anchor =
                  series.xTickIndices.length === 1
                    ? 'middle'
                    : isFirst
                      ? 'start'
                      : isLast
                        ? 'end'
                        : 'middle'
                const dx =
                  series.xTickIndices.length > 1 && isFirst
                    ? -6
                    : series.xTickIndices.length > 1 && isLast
                      ? 4
                      : 0
                return (
                  <g key={point.date}>
                    <line
                      x1={x}
                      x2={x}
                      y1={padTop + plotHeight}
                      y2={padTop + plotHeight + 4}
                      className="study-trend-axis-tick"
                    />
                    <text
                      x={x}
                      dx={dx}
                      y={padTop + plotHeight + 19}
                      textAnchor={anchor}
                      className={`study-trend-axis-label ${point.isToday ? 'is-today' : ''}`}
                    >
                      {formatTrendShortDate(point.date, spansMultipleYears)}
                    </text>
                  </g>
                )
              })}

              {/* Crosshair e punti attivi in hover / tastiera */}
              {activePoint && (
                <g className="study-trend-hover-layer" aria-hidden="true">
                  <line
                    x1={activeX}
                    x2={activeX}
                    y1={padTop}
                    y2={padTop + plotHeight}
                    className="study-trend-crosshair"
                  />
                  {showRawActiveDot && (
                    <circle
                      cx={activeX}
                      cy={activeRawY}
                      r={2.8}
                      className="study-trend-raw-active-dot"
                    />
                  )}
                  <circle
                    cx={activeX}
                    cy={activePrimaryY}
                    r={6.5}
                    className="study-trend-active-halo"
                  />
                  <circle
                    cx={activeX}
                    cy={activePrimaryY}
                    r={4}
                    className="study-trend-active-dot"
                  />
                </g>
              )}

              {/* Area interattiva continua sull'intero plot */}
              <rect
                x={padLeft}
                y={padTop}
                width={plotWidth}
                height={plotHeight}
                fill="transparent"
                className={`study-trend-hit-area ${onSelectDay ? 'is-clickable' : ''}`}
                onPointerMove={(event) =>
                  updateIndexFromClientX(
                    event.clientX,
                    event.currentTarget.ownerSVGElement ?? event.currentTarget
                  )
                }
                onPointerLeave={() => setActiveIndex(null)}
                onClick={handlePlotClick}
              />
            </svg>

            {activePoint && (
              <div
                ref={tooltipRef}
                className="study-trend-tooltip"
                style={{
                  left: `${Math.round(tooltipLeft)}px`,
                  top: `${Math.round(tooltipTop)}px`
                }}
                role="status"
                aria-live="polite"
              >
                <div className="study-trend-tooltip-head">
                  <strong>{formatTrendFullDate(activePoint.date)}</strong>
                  {activePoint.isToday && (
                    <span className="study-trend-today-badge">Oggi</span>
                  )}
                </div>
                <div className="study-trend-tooltip-rows">
                  <div className="study-trend-tooltip-row">
                    <span>
                      <i
                        className={`study-trend-swatch ${movingAverage === 1 ? 'is-primary' : 'is-raw'}`}
                      />
                      Studio del giorno
                    </span>
                    <strong>{formatTrendDuration(activePoint.rawSeconds)}</strong>
                  </div>
                  {movingAverage > 1 && (
                    <div className="study-trend-tooltip-row">
                      <span>
                        <i className="study-trend-swatch is-primary" />
                        Media mobile {movingAverage} gg
                      </span>
                      <strong>
                        {formatTrendDuration(activePoint.movingAvgSeconds)}
                      </strong>
                    </div>
                  )}
                  <div className="study-trend-tooltip-row is-delta">
                    <span>Rispetto alla media</span>
                    <strong
                      className={
                        activePoint.deltaFromAvgSeconds >= 30
                          ? 'is-positive'
                          : activePoint.deltaFromAvgSeconds <= -30
                            ? 'is-negative'
                            : ''
                      }
                    >
                      {formatTrendSignedDelta(activePoint.deltaFromAvgSeconds)}
                    </strong>
                  </div>
                </div>
                {onSelectDay && (
                  <div className="study-trend-tooltip-hint">
                    Clicca per aprire in «La mia giornata»
                  </div>
                )}
              </div>
            )}
          </div>

          <footer className="study-trend-footer">
            <div className="study-trend-legend" aria-label="Legenda grafico">
              <span className="study-trend-legend-item">
                <i className="study-trend-swatch is-primary" aria-hidden="true" />
                {movingAverage === 1
                  ? 'Ore giornaliere'
                  : `Media mobile ${movingAverage} gg`}
              </span>
              {movingAverage > 1 && (
                <span className="study-trend-legend-item">
                  <i className="study-trend-swatch is-raw" aria-hidden="true" />
                  Valori giornalieri
                </span>
              )}
              {series.averageDailySeconds > 0 && (
                <span className="study-trend-legend-item">
                  <i className="study-trend-swatch is-avg" aria-hidden="true" />
                  Media del periodo
                </span>
              )}
            </div>
            <span className="study-trend-footnote">
              Solo corsi attivi · giorni senza studio = 0h
              {onSelectDay ? ' · clicca un giorno per i dettagli' : ''}
            </span>
          </footer>
        </>
      )}
    </section>
  )
}
