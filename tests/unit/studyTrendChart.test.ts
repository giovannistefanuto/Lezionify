import { describe, expect, it } from 'vitest'
import {
  buildStudyTrendSeries,
  computeYAxisScale,
  DEFAULT_STUDY_TREND_PREFERENCES,
  formatTrendDuration,
  formatTrendSignedDelta,
  formatYAxisTick,
  getStudyTrendSessionPreferences,
  resetStudyTrendSessionPreferences,
  setStudyTrendSessionPreferences
} from '../../src/utils/studyTrendChart'

describe('buildStudyTrendSeries', () => {
  it('costruisce gli ultimi 30 giorni continui con zeri intermedi, scala Y sul picco e statistiche corrette', () => {
    const series = buildStudyTrendSeries(
      [
        { date: '2026-12-01', totalSeconds: 3600 },
        { date: '2026-12-10', totalSeconds: 10800 },
        { date: '2026-12-23', totalSeconds: 5400 }
      ],
      { range: '30d', movingAverage: 1, today: '2026-12-23' }
    )

    expect(series.hasAnyData).toBe(true)
    expect(series.startDate).toBe('2026-11-24')
    expect(series.endDate).toBe('2026-12-23')
    expect(series.points).toHaveLength(30)
    expect(series.points[0].date).toBe('2026-11-24')
    expect(series.points[0].rawSeconds).toBe(0)
    expect(series.points.at(-1)?.date).toBe('2026-12-23')
    expect(series.points.at(-1)?.isToday).toBe(true)
    expect(series.points.at(-1)?.rawSeconds).toBe(5400)
    expect(series.totalSeconds).toBe(19800)
    expect(series.activeDays).toBe(3)
    expect(series.averageDailySeconds).toBe(Math.round(19800 / 30))
    expect(series.peakDay).toEqual({ date: '2026-12-10', seconds: 10800 })
    // Picco = 3h -> scala stretta sul valore massimo
    expect(series.yMaxHours).toBe(3)
    expect(series.yTicks).toEqual([0, 1, 2, 3])
  })

  it('calcola la media mobile trailing con lookback reale oltre la finestra e adattamento sui primissimi giorni dello storico', () => {
    const seriesAll = buildStudyTrendSeries(
      [
        { date: '2026-12-20', totalSeconds: 7200 }, // giorno 1: 2h
        { date: '2026-12-21', totalSeconds: 3600 }, // giorno 2: 1h
        // 2026-12-22 mancante -> 0h
        { date: '2026-12-23', totalSeconds: 10800 } // giorno 4: 3h
      ],
      { range: 'all', movingAverage: 3, today: '2026-12-23' }
    )

    expect(seriesAll.points.map((p) => p.date)).toEqual([
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
      '2026-12-23'
    ])
    // Giorno 1: solo 1 giorno trascorso -> 2h
    expect(seriesAll.points[0].movingAvgSeconds).toBe(7200)
    // Giorno 2: 2 giorni trascorsi -> (2h + 1h) / 2 = 1.5h = 5400s
    expect(seriesAll.points[1].movingAvgSeconds).toBe(5400)
    // Giorno 3: 3 giorni -> (2h + 1h + 0h) / 3 = 1h = 3600s
    expect(seriesAll.points[2].movingAvgSeconds).toBe(3600)
    // Giorno 4: ultimi 3 giorni (21, 22, 23) -> (1h + 0h + 3h) / 3 = 4800s
    expect(seriesAll.points[3].movingAvgSeconds).toBe(4800)

    // Lookback oltre l'inizio della finestra di 30 giorni:
    // 2026-11-24 è il primo giorno della finestra 30d; i due giorni precedenti (22 e 23 nov) devono entrare nella media mobile a 3 gg!
    const seriesLookback = buildStudyTrendSeries(
      [
        { date: '2026-11-22', totalSeconds: 10800 }, // 3h
        { date: '2026-11-23', totalSeconds: 10800 }, // 3h
        { date: '2026-11-24', totalSeconds: 0 },
        { date: '2026-12-23', totalSeconds: 3600 } // 1h
      ],
      { range: '30d', movingAverage: 3, today: '2026-12-23' }
    )
    expect(seriesLookback.points[0].date).toBe('2026-11-24')
    // Media su 22, 23, 24 nov = (3h + 3h + 0h) / 3 = 2h = 7200s
    expect(seriesLookback.points[0].movingAvgSeconds).toBe(7200)
    // La scala Y copre anche un picco della media mobile da lookback (2h > 1h raw nella finestra)
    expect(seriesLookback.yMaxHours).toBeGreaterThanOrEqual(2)
  })

  it('supporta gli intervalli 2m, 3m, 6m (con gestione fine mese) e Tutto', () => {
    const history = [
      { date: '2025-10-15', totalSeconds: 3600 },
      { date: '2026-03-31', totalSeconds: 7200 }
    ]

    const twoMonths = buildStudyTrendSeries(history, {
      range: '2m',
      movingAverage: 1,
      today: '2026-03-31'
    })
    expect(twoMonths.startDate).toBe('2026-01-31')
    expect(twoMonths.endDate).toBe('2026-03-31')

    // 2026-04-30 meno 2 mesi = 2026-02-28 (nessun overflow su marzo!)
    const febClamp = buildStudyTrendSeries(
      [{ date: '2026-01-01', totalSeconds: 3600 }],
      { range: '2m', movingAverage: 1, today: '2026-04-30' }
    )
    expect(febClamp.startDate).toBe('2026-02-28')

    const threeMonths = buildStudyTrendSeries(history, {
      range: '3m',
      movingAverage: 5,
      today: '2026-03-31'
    })
    expect(threeMonths.startDate).toBe('2025-12-31')

    const sixMonths = buildStudyTrendSeries(history, {
      range: '6m',
      movingAverage: 10,
      today: '2026-03-31'
    })
    expect(sixMonths.startDate).toBe('2025-09-30')

    const all = buildStudyTrendSeries(history, {
      range: 'all',
      movingAverage: 1,
      today: '2026-03-31'
    })
    expect(all.startDate).toBe('2025-10-15')
    expect(all.endDate).toBe('2026-03-31')
  })

  it('gestisce storico vuoto, singolo giorno, date future e valori non validi senza NaN', () => {
    const empty = buildStudyTrendSeries([], {
      range: '30d',
      movingAverage: 3,
      today: '2026-12-23'
    })
    expect(empty.hasAnyData).toBe(false)
    expect(empty.points).toEqual([])
    expect(empty.peakDay).toBeNull()

    const single = buildStudyTrendSeries(
      [
        { date: '2026-12-23', totalSeconds: 1800 }, // 30 min = 0.5h
        { date: '2026-12-30', totalSeconds: 99999 }, // futuro -> ignorato
        { date: 'invalid-date', totalSeconds: 3600 }, // invalido -> ignorato
        { date: '2026-12-22', totalSeconds: Number.NaN }
      ],
      { range: 'all', movingAverage: 3, today: '2026-12-23' }
    )
    expect(single.hasAnyData).toBe(true)
    expect(single.points).toHaveLength(1)
    expect(single.points[0].rawHours).toBe(0.5)
    expect(single.yMaxHours).toBeGreaterThanOrEqual(0.5)
    expect(single.xTickIndices).toEqual([0])
  })

  it('conserva le preferenze solo in memoria di sessione con default 30d e media mobile 3 gg', () => {
    resetStudyTrendSessionPreferences()
    expect(getStudyTrendSessionPreferences()).toEqual({
      range: '30d',
      movingAverage: 3,
      courseCode: null
    })
    expect(DEFAULT_STUDY_TREND_PREFERENCES).toEqual({
      range: '30d',
      movingAverage: 3,
      courseCode: null
    })

    setStudyTrendSessionPreferences({
      range: '6m',
      movingAverage: 10,
      courseCode: 'ML'
    })
    expect(getStudyTrendSessionPreferences()).toEqual({
      range: '6m',
      movingAverage: 10,
      courseCode: 'ML'
    })

    resetStudyTrendSessionPreferences()
    expect(getStudyTrendSessionPreferences()).toEqual({
      range: '30d',
      movingAverage: 3,
      courseCode: null
    })
  })

  it('scala l asse Y sul picco con tacche leggibili e formatta durate e scostamenti', () => {
    for (const peak of [0.35, 1.4, 3.2, 4.8, 6.2, 9.5, 14.3]) {
      const { yMaxHours, yTicks } = computeYAxisScale(peak)
      expect(yMaxHours).toBeGreaterThanOrEqual(peak)
      expect(yTicks[0]).toBe(0)
      expect(yTicks.at(-1)).toBe(yMaxHours)
      expect(yTicks.length).toBeGreaterThanOrEqual(3)
      expect(yTicks.length).toBeLessThanOrEqual(6)
    }

    expect(formatTrendDuration(0)).toBe('0 min')
    expect(formatTrendDuration(2700)).toBe('45 min')
    expect(formatTrendDuration(5400)).toBe('1h 30m')
    expect(formatTrendSignedDelta(1800)).toBe('+30 min')
    expect(formatTrendSignedDelta(-5400)).toBe('−1h 30m')
    expect(formatTrendSignedDelta(10)).toBe('in linea')
    expect(formatYAxisTick(0)).toBe('0h')
    expect(formatYAxisTick(0.5)).toBe('30m')
    expect(formatYAxisTick(2)).toBe('2h')
    expect(formatYAxisTick(1.5)).toBe('1h 30m')
  })
})
