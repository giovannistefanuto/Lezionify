import React, { act } from 'react'
import type { Root } from 'react-dom/client'
import { Dashboard } from '../../src/components/Dashboard'
import type { CourseStats, StudyAnalytics } from '../../shared/archive'
import { addCalendarDays } from '../../shared/calendarDate'
import { resetStudyTrendSessionPreferences } from '../../src/utils/studyTrendChart'

declare const require: any

function buildSyntheticAnalytics(today: string): StudyAnalytics {
  const dailyHistory: Array<{ date: string; totalSeconds: number }> = []
  const byCourseMap: Record<string, Array<{ date: string; totalSeconds: number }>> = {
    ML: [],
    RL: [],
    DS: []
  }

  let totalSemesterSeconds = 0
  let mlTotal = 0
  let rlTotal = 0
  let dsTotal = 0

  // 190 giorni di storico sintetico realistico (sessioni, pause domenicali, picchi pre-esame)
  for (let offset = -189; offset <= 0; offset++) {
    const date = addCalendarDays(today, offset)
    const dayIndex = offset + 189
    const weekday = dayIndex % 7
    // Qualche giorno di riposo a 0h
    if (weekday === 6 && dayIndex % 14 !== 0) continue
    if (dayIndex % 19 === 0) continue

    const sprintBoost = dayIndex > 155 ? 1.45 : dayIndex > 90 && dayIndex < 118 ? 1.3 : 1.0
    const wave = Math.sin(dayIndex / 5.5) * 0.45 + Math.cos(dayIndex / 13) * 0.35 + 1.15
    const baseHours = Math.max(0.5, Math.min(6.4, wave * 2.15 * sprintBoost))
    const totalSeconds = Math.round(baseHours * 3600)

    const mlShare = dayIndex % 3 === 0 ? 0.55 : 0.35
    const rlShare = dayIndex % 4 === 0 ? 0.4 : 0.35
    const mlSeconds = Math.round(totalSeconds * mlShare)
    const rlSeconds = Math.round(totalSeconds * rlShare)
    const dsSeconds = Math.max(0, totalSeconds - mlSeconds - rlSeconds)

    dailyHistory.push({ date, totalSeconds })
    if (mlSeconds > 0) {
      byCourseMap.ML.push({ date, totalSeconds: mlSeconds })
      mlTotal += mlSeconds
    }
    if (rlSeconds > 0) {
      byCourseMap.RL.push({ date, totalSeconds: rlSeconds })
      rlTotal += rlSeconds
    }
    if (dsSeconds > 0) {
      byCourseMap.DS.push({ date, totalSeconds: dsSeconds })
      dsTotal += dsSeconds
    }
    totalSemesterSeconds += totalSeconds
  }

  const todayEntry = dailyHistory.at(-1)
  const todaySeconds = todayEntry?.date === today ? todayEntry.totalSeconds : 7200

  return {
    todaySeconds,
    todayByCourse: { ML: Math.round(todaySeconds * 0.5), RL: Math.round(todaySeconds * 0.5) },
    weekDays: [],
    dailyHistory,
    dailyCourseHistory: byCourseMap,
    weekAvgDailySeconds: 10800,
    monthAvgDailySeconds: 9600,
    totalSemesterSeconds,
    currentStreakDays: 6,
    courseLectureAverages: [
      { courseCode: 'ML', timedCompletedLectures: 12, averageStudySeconds: 5100 },
      { courseCode: 'RL', timedCompletedLectures: 9, averageStudySeconds: 4600 },
      { courseCode: 'DS', timedCompletedLectures: 8, averageStudySeconds: 4200 }
    ],
    sourceBreakdown: {
      today: {
        focusObserved: Math.round(todaySeconds * 0.8),
        externalDeclared: Math.round(todaySeconds * 0.2),
        manualDeclared: 0,
        repetitionAudio: 0,
        repetitionEstimated: 0,
        legacyUnlocated: 0
      },
      semester: {
        focusObserved: Math.round(totalSemesterSeconds * 0.78),
        externalDeclared: Math.round(totalSemesterSeconds * 0.14),
        manualDeclared: Math.round(totalSemesterSeconds * 0.08),
        repetitionAudio: 0,
        repetitionEstimated: 0,
        legacyUnlocated: 0
      }
    },
    records: {
      bestDay: { date: addCalendarDays(today, -11), seconds: 22800 },
      bestWeek: { date: addCalendarDays(today, -17), seconds: 98400 },
      bestStreak: {
        days: 14,
        start: addCalendarDays(today, -32),
        end: addCalendarDays(today, -19)
      },
      longestFocusSeconds: 7800
    },
    courseBreakdown: [
      {
        courseCode: 'ML',
        totalSeconds: mlTotal,
        percentage: Math.round((mlTotal / Math.max(1, totalSemesterSeconds)) * 100)
      },
      {
        courseCode: 'RL',
        totalSeconds: rlTotal,
        percentage: Math.round((rlTotal / Math.max(1, totalSemesterSeconds)) * 100)
      },
      {
        courseCode: 'DS',
        totalSeconds: dsTotal,
        percentage: Math.round((dsTotal / Math.max(1, totalSemesterSeconds)) * 100)
      }
    ]
  }
}

export async function runStudyTrendScenarios(root: Root, api: any) {
  const ipc = require('electron').ipcRenderer
  const check = (value: unknown, message: string) => {
    if (!value) throw new Error(message)
  }

  const today = '2026-12-23'
  const analytics = buildSyntheticAnalytics(today)
  const previous = { ...api }
  const style = document.createElement('style')
  style.textContent = await ipc.invoke('video-import-styles')
  document.head.append(style)

  const courseStats: CourseStats[] = [
    {
      courseCode: 'ML',
      totalLectures: 18,
      completedLectures: 12,
      inProgressLectures: 3,
      toStudyLectures: 3,
      totalAudioSeconds: 18 * 5400,
      pipelineStatus: { audioOnly: 0, transcriptAvailable: 1, markdownReady: 17 }
    },
    {
      courseCode: 'RL',
      totalLectures: 14,
      completedLectures: 9,
      inProgressLectures: 2,
      toStudyLectures: 3,
      totalAudioSeconds: 14 * 5400,
      pipelineStatus: { audioOnly: 0, transcriptAvailable: 0, markdownReady: 14 }
    },
    {
      courseCode: 'DS',
      totalLectures: 12,
      completedLectures: 8,
      inProgressLectures: 1,
      toStudyLectures: 3,
      totalAudioSeconds: 12 * 5400,
      pipelineStatus: { audioOnly: 1, transcriptAvailable: 0, markdownReady: 11 }
    },
    {
      courseCode: 'VUOTO',
      totalLectures: 2,
      completedLectures: 0,
      inProgressLectures: 0,
      toStudyLectures: 2,
      totalAudioSeconds: 3600,
      pipelineStatus: { audioOnly: 0, transcriptAvailable: 0, markdownReady: 2 }
    }
  ]

  const settings: any = {
    courses: {
      ML: { code: 'ML', cfu: 9, color: '#226649' },
      RL: { code: 'RL', cfu: 6, color: '#2563eb' },
      DS: { code: 'DS', cfu: 6, color: '#d97706' },
      VUOTO: { code: 'VUOTO', cfu: 3, color: '#7c3aed' }
    },
    courseConfigs: {}
  }

  const renderDashboard = async () =>
    act(async () => {
      root.render(
        <main className="main-content" style={{ padding: '24px 32px', maxWidth: 1180, margin: '0 auto' }}>
          <Dashboard
            courseStats={courseStats}
            initialAnalytics={analytics}
            selectedCourseInfo={null}
            setSelectedCourseInfo={() => {}}
            onOpenCourseInfo={() => {}}
            formatDuration={(s) => `${Math.floor(s / 3600)}h`}
            settings={settings}
            examToday={today}
            saveCourseConfig={async () => {}}
          />
        </main>
      )
    })

  const findPill = (label: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('.study-trend-pill')].find(
      (btn) => btn.textContent?.trim() === label
    )

  const settle = async () =>
    act(async () => {
      await new Promise((r) => setTimeout(r, 30))
    })

  const scrollCardIntoView = async () => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const card = document.querySelector<HTMLElement>('.study-trend-card')!
      card.scrollIntoView({ behavior: 'instant', block: 'start' })
      await act(async () => {
        await new Promise((r) => setTimeout(r, 40))
      })
      const top = card.getBoundingClientRect().top
      if (top >= -2 && top <= 100) return
    }
  }

  try {
    resetStudyTrendSessionPreferences()
    api.getStudyAnalytics = async () => analytics
    api.getStudyDay = async (date: string) => ({
      date,
      timeZone: 'Europe/Rome',
      creditedSeconds: 5400,
      observedSeconds: 5400,
      unlocatedSeconds: 0,
      longestBlockSeconds: 3600,
      medianBlockSeconds: 1800,
      contextChanges: 2,
      incomplete: false,
      recovered: false,
      segments: [],
      credits: [],
      interruptions: [],
      forecasts: []
    })

    await ipc.invoke('feature-test-window-size', { width: 1240, height: 820 })
    await ipc.invoke('feature-test-zoom', 1)
    await renderDashboard()
    await settle()

    // 1. Verifica default 30 gg + media mobile 3 gg + traccia grezza presente
    check(findPill('30 gg')?.getAttribute('aria-pressed') === 'true', 'Default range must be 30 gg')
    check(findPill('3 gg')?.getAttribute('aria-pressed') === 'true', 'Default moving average must be 3 gg')
    check(Boolean(document.querySelector('.study-trend-main-line')), 'Primary line missing')
    check(Boolean(document.querySelector('.study-trend-raw-line')), 'Raw daily backdrop missing for 3 gg MA')

    const deepDive = document.querySelector<HTMLElement>('.dashboard-deep-dive')!
    deepDive.scrollIntoView({ behavior: 'instant', block: 'start' })
    await settle()
    await ipc.invoke('capture-video-import', 'trend-dashboard-light')

    // 2. Dark mode + hover tooltip
    document.documentElement.setAttribute('data-theme', 'dark')
    await settle()
    const hitArea = document.querySelector<SVGRectElement>('.study-trend-hit-area')!
    const box = hitArea.getBoundingClientRect()
    await act(async () => {
      hitArea.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: box.left + box.width * 0.62,
          clientY: box.top + box.height * 0.5
        })
      )
    })
    await settle()
    check(Boolean(document.querySelector('.study-trend-tooltip')), 'Hover tooltip did not appear')
    await ipc.invoke('capture-video-import', 'trend-hover-dark')

    // 3. Switch to "Tutto" + media mobile 10 gg (light mode)
    document.documentElement.removeAttribute('data-theme')
    await act(async () => {
      hitArea.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
      findPill('Tutto')!.click()
      findPill('10 gg')!.click()
    })
    await scrollCardIntoView()
    check(findPill('Tutto')?.getAttribute('aria-pressed') === 'true', 'Tutto range did not activate')
    check(findPill('10 gg')?.getAttribute('aria-pressed') === 'true', '10 gg MA did not activate')
    await ipc.invoke('capture-video-import', 'trend-all-ma10-light')

    // 4. Filtro singolo corso + 1 gg (nessuna traccia raw di sfondo) in dark mode
    document.documentElement.setAttribute('data-theme', 'dark')
    const select = document.querySelector<HTMLSelectElement>('.study-trend-select')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(select, 'ML')
      select.dispatchEvent(new Event('change', { bubbles: true }))
      findPill('3 mesi')!.click()
      findPill('1 gg')!.click()
    })
    await scrollCardIntoView()
    check(!document.querySelector('.study-trend-raw-line'), 'Raw backdrop must not render for 1 gg')
    check(document.querySelector('.study-trend-course-pill')?.textContent?.includes('ML'), 'Course pill missing for ML')
    await ipc.invoke('capture-video-import', 'trend-course-ma1-dark')

    // 5. Verifica memoria di sessione su smontaggio/rimontaggio e reset alla chiusura app
    await act(async () => root.render(null))
    await renderDashboard()
    await settle()
    check(findPill('3 mesi')?.getAttribute('aria-pressed') === 'true', 'Session range preference did not persist across view switch')
    check(findPill('1 gg')?.getAttribute('aria-pressed') === 'true', 'Session MA preference did not persist across view switch')
    check(document.querySelector<HTMLSelectElement>('.study-trend-select')?.value === 'ML', 'Session course filter did not persist across view switch')

    resetStudyTrendSessionPreferences()
    await act(async () => root.render(null))
    await renderDashboard()
    await settle()
    check(findPill('30 gg')?.getAttribute('aria-pressed') === 'true', 'Range must reset to 30 gg on app restart')
    check(findPill('3 gg')?.getAttribute('aria-pressed') === 'true', 'MA must reset to 3 gg on app restart')
    check(document.querySelector<HTMLSelectElement>('.study-trend-select')?.value === '', 'Course filter must reset to all courses on app restart')

    // 6. Verifica layout stretto (640px) e zoom 200%
    document.documentElement.removeAttribute('data-theme')
    await ipc.invoke('feature-test-window-size', { width: 640, height: 820 })
    await act(async () => {
      window.dispatchEvent(new Event('resize'))
      await new Promise((r) => setTimeout(r, 150))
    })
    await scrollCardIntoView()
    const cardNarrow = document.querySelector<HTMLElement>('.study-trend-card')!
    check(
      cardNarrow.getBoundingClientRect().right <= window.innerWidth + 1,
      `StudyTrendChart overflows narrow viewport (right=${cardNarrow.getBoundingClientRect().right}, innerWidth=${window.innerWidth})`
    )
    await ipc.invoke('capture-video-import', 'trend-narrow-light')

    await ipc.invoke('feature-test-window-size', { width: 1240, height: 820 })
    await ipc.invoke('feature-test-zoom', 2)
    await act(async () => {
      window.dispatchEvent(new Event('resize'))
      await new Promise((r) => setTimeout(r, 150))
    })
    await scrollCardIntoView()
    const cardZoom = document.querySelector<HTMLElement>('.study-trend-card')!
    check(
      cardZoom.getBoundingClientRect().right <= window.innerWidth + 1,
      `StudyTrendChart overflows at 200% zoom (right=${cardZoom.getBoundingClientRect().right}, innerWidth=${window.innerWidth})`
    )
    await ipc.invoke('capture-video-import', 'trend-zoom200-light')
    document.querySelector<HTMLElement>('.study-trend-canvas-wrap')!.scrollIntoView({
      behavior: 'instant',
      block: 'center'
    })
    await settle()
    await ipc.invoke('capture-video-import', 'trend-zoom200-canvas-light')

    // 7. Click-to-inspect (giorno + propagazione filtro corso verso "La mia giornata") e stato vuoto corso
    await ipc.invoke('feature-test-zoom', 1)
    await act(async () => {
      window.dispatchEvent(new Event('resize'))
      await new Promise((r) => setTimeout(r, 80))
    })
    const timelineInputBefore = document.querySelector<HTMLInputElement>('.study-day-date input')!.value
    const clickArea = document.querySelector<SVGRectElement>('.study-trend-hit-area')!
    const clickBox = clickArea.getBoundingClientRect()
    await act(async () => {
      clickArea.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          clientX: clickBox.left + clickBox.width * 0.62,
          clientY: clickBox.top + clickBox.height * 0.5
        })
      )
    })
    await settle()
    const timelineInputAfter = document.querySelector<HTMLInputElement>('.study-day-date input')!.value
    check(
      timelineInputAfter !== timelineInputBefore && timelineInputAfter < today,
      `Clicking chart day must update StudyDayTimeline date (before=${timelineInputBefore}, after=${timelineInputAfter})`
    )

    const selectForClick = document.querySelector<HTMLSelectElement>('.study-trend-select')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(selectForClick, 'ML')
      selectForClick.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await settle()
    const mlHit = document.querySelector<SVGRectElement>('.study-trend-hit-area')!
    const mlBox = mlHit.getBoundingClientRect()
    await act(async () => {
      mlHit.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          clientX: mlBox.left + mlBox.width * 0.5,
          clientY: mlBox.top + mlBox.height * 0.5
        })
      )
    })
    await settle()
    const timelineCourseSelect = document.querySelector<HTMLSelectElement>('.study-day-filters select')!
    check(
      timelineCourseSelect.value === JSON.stringify('ML'),
      `Clicking chart day while filtered to ML must sync StudyDayTimeline course filter (got ${timelineCourseSelect.value})`
    )

    const selectEmpty = document.querySelector<HTMLSelectElement>('.study-trend-select')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(selectEmpty, 'VUOTO')
      selectEmpty.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await settle()
    const resetBtn = document.querySelector<HTMLButtonElement>('.study-trend-empty button')
    check(Boolean(resetBtn), 'Empty course state must provide reset button')
    await act(async () => resetBtn!.click())
    await settle()
    check(Boolean(document.querySelector('.study-trend-main-line')), 'Reset button did not restore chart')
  } finally {
    resetStudyTrendSessionPreferences()
    await act(async () => root.render(null))
    Object.keys(api).forEach((key) => {
      if (!Object.hasOwn(previous, key)) delete api[key]
    })
    Object.assign(api, previous)
    style.remove()
    document.documentElement.removeAttribute('data-theme')
    await ipc.invoke('feature-test-zoom', 1)
    await ipc.invoke('feature-test-window-size', false)
  }
}
