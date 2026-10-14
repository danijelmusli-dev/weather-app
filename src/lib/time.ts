// Open-Meteo times are wall-clock times in the *place's* timezone, with no offset.
// They are formatted from their string parts so the browser's timezone never shifts them.

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function weekdayIndex(isoDate: string): number {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/** "2026-10-14T20:15" -> "20:15" */
export function formatClock(isoLocal: string): string {
  return isoLocal.slice(11, 16)
}

/** "2026-10-14T20:15" -> "Wed, 14 Oct" */
export function formatDayMonth(isoLocal: string): string {
  const day = Number(isoLocal.slice(8, 10))
  const month = MONTHS[Number(isoLocal.slice(5, 7)) - 1]
  return `${WEEKDAYS[weekdayIndex(isoLocal)]}, ${day} ${month}`
}

/** First row of the daily list reads "Today", the rest are weekday names. */
export function formatWeekday(isoDate: string, index: number): string {
  return index === 0 ? 'Today' : WEEKDAYS[weekdayIndex(isoDate)]
}

/** Compares two local timestamps down to the hour. */
export function sameHour(a: string, b: string): boolean {
  return a.slice(0, 13) === b.slice(0, 13)
}

function minutesSinceEpoch(isoLocal: string): number {
  const [y, mo, d] = isoLocal.slice(0, 10).split('-').map(Number)
  const [h, mi] = isoLocal.slice(11, 16).split(':').map(Number)
  return Date.UTC(y, mo - 1, d, h, mi) / 60000
}

/**
 * Near the poles Open-Meteo reports sunrise === sunset (polar night, both "00:00")
 * or sunset exactly 24h after sunrise (polar day). Neither is a real clock time,
 * so they are treated as "no sun events".
 */
export function sunTimes(
  sunrise: string | null,
  sunset: string | null,
): { sunrise: string; sunset: string } | null {
  if (!sunrise || !sunset) return null
  const span = minutesSinceEpoch(sunset) - minutesSinceEpoch(sunrise)
  if (span <= 0 || span >= 24 * 60) return null
  return { sunrise, sunset }
}
