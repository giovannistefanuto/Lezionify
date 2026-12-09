import { describe, expect, it, beforeEach } from 'vitest'
import { clearUpdateSnooze, isUpdateSnoozedToday, localDayKey, snoozeUpdateForToday } from '../../src/utils/updateSnooze'

describe('updateSnooze', () => {
  const storage = new Map<string, string>()

  beforeEach(() => {
    storage.clear()
    ;(globalThis as unknown as { window: { localStorage: Storage } }).window = {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => { storage.set(key, value) },
        removeItem: (key: string) => { storage.delete(key) },
        clear: () => { storage.clear() },
        key: () => null,
        length: 0
      }
    }
  })

  it('silenzia gli avvisi per il resto della giornata locale e li riattiva il giorno successivo', () => {
    const today = new Date(2026, 11, 9, 10, 30, 0)
    const laterToday = new Date(2026, 11, 9, 23, 59, 0)
    const tomorrow = new Date(2026, 11, 10, 0, 1, 0)

    expect(localDayKey(today)).toBe('2026-12-09')
    expect(isUpdateSnoozedToday(today)).toBe(false)

    snoozeUpdateForToday(today)
    expect(isUpdateSnoozedToday(laterToday)).toBe(true)
    expect(isUpdateSnoozedToday(tomorrow)).toBe(false)

    clearUpdateSnooze()
    expect(isUpdateSnoozedToday(laterToday)).toBe(false)
  })
})
