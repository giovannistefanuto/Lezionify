const SNOOZE_DAY_STORAGE_KEY = 'lezionify:update-banner-snooze-day'

export function localDayKey(now = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isUpdateSnoozedToday(now = new Date()): boolean {
  try {
    return window.localStorage.getItem(SNOOZE_DAY_STORAGE_KEY) === localDayKey(now)
  } catch {
    return false
  }
}

export function snoozeUpdateForToday(now = new Date()): void {
  try {
    window.localStorage.setItem(SNOOZE_DAY_STORAGE_KEY, localDayKey(now))
  } catch {
    /* Storage unavailable */
  }
}

export function clearUpdateSnooze(): void {
  try {
    window.localStorage.removeItem(SNOOZE_DAY_STORAGE_KEY)
  } catch {
    /* Storage unavailable */
  }
}
