import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ArchiveService } from '../../electron/main/archive'
import type { StudyStatsSnapshot } from '../../shared/archive'
import { formatLocalCalendarDate } from '../../shared/calendarDate'

const dirs: string[] = []
const services: ArchiveService[] = []

afterEach(async () => {
  while (services.length) services.pop()!.destroy()
  while (dirs.length) {
    await rm(dirs.pop()!, { recursive: true, force: true })
  }
})

async function createService() {
  const dir = await mkdtemp(join(tmpdir(), 'lezionify-stats-bg-'))
  dirs.push(dir)
  const service = new ArchiveService(dir, undefined, false)
  services.push(service)
  await service.initialize()
  return service
}

describe('ArchiveService — cache e aggiornamento parallelo statistiche', () => {
  it('emette automaticamente uno snapshot aggiornato in background dopo modifiche ai dati di studio', async () => {
    const service = await createService()
    const snapshots: StudyStatsSnapshot[] = []
    const unsubscribe = service.onStatsUpdated((snapshot) => {
      snapshots.push(snapshot)
    })

    const today = formatLocalCalendarDate()
    await service.addManualStudyTime('ALGO', 30, today)

    // Attende il debounce in background (60ms) + calcolo
    await new Promise((resolve) => setTimeout(resolve, 250))

    expect(snapshots.length).toBeGreaterThanOrEqual(1)
    const latest = snapshots.at(-1)!
    expect(latest.analytics.todaySeconds).toBe(1800)
    expect(latest.analytics.todayByCourse.ALGO).toBe(1800)

    // Chiamata successiva a getStudyAnalytics riusa la cache senza ricalcolare
    const cached1 = await service.getStudyAnalytics()
    const cached2 = await service.getStudyAnalytics()
    expect(cached1).toBe(cached2)
    expect(cached1.todaySeconds).toBe(1800)

    // Una nuova mutazione invalida la cache e aggiorna nuovamente in background
    await service.addManualStudyTime('ALGO', 15, today)
    await new Promise((resolve) => setTimeout(resolve, 250))

    const latestAfter = snapshots.at(-1)!
    expect(latestAfter.analytics.todaySeconds).toBe(2700)
    expect((await service.getStudyAnalytics()).todaySeconds).toBe(2700)

    unsubscribe()
  })

  it('aggiorna le statistiche in background anche dopo modifiche a corsi/archiviazione', async () => {
    const service = await createService()
    const today = formatLocalCalendarDate()
    await service.addManualStudyTime('SO', 20, today)
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect((await service.getStudyAnalytics()).todaySeconds).toBe(1200)

    const snapshots: StudyStatsSnapshot[] = []
    service.onStatsUpdated((s) => snapshots.push(s))

    // Archiviando il corso, le statistiche dei corsi attivi devono azzerarsi in background
    await service.saveCourse({
      code: 'SO',
      name: 'Sistemi Operativi',
      cfu: 6,
      lectureHours: 48,
      individualStudyHours: 102,
      totalHours: 150,
      startDate: '2026-09-15',
      endDate: '2026-12-20',
      schedule: []
    })
    await service.setCourseArchived('SO', true)
    await new Promise((resolve) => setTimeout(resolve, 250))

    expect(snapshots.length).toBeGreaterThanOrEqual(1)
    expect(snapshots.at(-1)!.analytics.todaySeconds).toBe(0)
  })
})
