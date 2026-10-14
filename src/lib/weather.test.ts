import { Moon, Sun } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { compassPoint, formatPercent, formatTemp } from './format'
import { formatClock, formatDayMonth, formatWeekday, sameHour, sunTimes } from './time'
import { weatherInfo } from './weatherCodes'

describe('weatherInfo', () => {
  it('switches clear-sky icon between day and night', () => {
    expect(weatherInfo(0, true).icon).toBe(Sun)
    expect(weatherInfo(0, false).icon).toBe(Moon)
  })
  it.each([
    [0, 'clear'],
    [3, 'cloudy'],
    [45, 'fog'],
    [63, 'rain'],
    [82, 'rain'],
    [75, 'snow'],
    [86, 'snow'],
    [95, 'storm'],
    [99, 'storm'],
  ])('code %i -> theme %s', (code, theme) => {
    expect(weatherInfo(code, true).theme).toBe(theme)
  })
  it('falls back for unknown codes', () => {
    expect(weatherInfo(42, true).label).toBe('Unknown conditions')
  })
})

describe('time helpers', () => {
  it('formats clock without timezone conversion', () => {
    expect(formatClock('2026-10-14T20:15')).toBe('20:15')
  })
  it('formats weekday + date from the string parts', () => {
    expect(formatDayMonth('2026-10-14T20:15')).toBe('Wed, 14 Oct')
    expect(formatDayMonth('2026-01-01T00:00')).toBe('Thu, 1 Jan')
  })
  it('labels the first day Today and the rest by weekday', () => {
    expect(formatWeekday('2026-10-14', 0)).toBe('Today')
    expect(formatWeekday('2026-10-15', 1)).toBe('Thu')
  })
  it('compares timestamps to the hour', () => {
    expect(sameHour('2026-10-14T20:15', '2026-10-14T20:00')).toBe(true)
    expect(sameHour('2026-10-14T20:15', '2026-10-14T21:00')).toBe(false)
  })
})

describe('format helpers', () => {
  it('rounds temperatures and never shows -0', () => {
    expect(formatTemp(13.6, 'metric')).toBe('14°')
    expect(formatTemp(-0.4, 'metric')).toBe('0°')
    expect(formatTemp(-3.5, 'metric')).toBe('-3°')
  })
  it('formats percentages, with a dash for null', () => {
    expect(formatPercent(20)).toBe('20%')
    expect(formatPercent(null)).toBe('–')
  })
  it('maps degrees to compass points', () => {
    expect(compassPoint(0)).toBe('N')
    expect(compassPoint(342)).toBe('N')
    expect(compassPoint(90)).toBe('E')
    expect(compassPoint(225)).toBe('SW')
    expect(compassPoint(360)).toBe('N')
    expect(compassPoint(-90)).toBe('W')
  })
})

describe('sunTimes (polar anomalies seen in the real API)', () => {
  it('returns normal sunrise and sunset', () => {
    expect(sunTimes('2026-10-14T07:11', '2026-10-14T18:12')).toEqual({
      sunrise: '2026-10-14T07:11',
      sunset: '2026-10-14T18:12',
    })
  })
  it('treats identical times as polar night (Alert, Canada: both 00:00)', () => {
    expect(sunTimes('2026-10-15T00:00', '2026-10-15T00:00')).toBeNull()
  })
  it('treats a 24h span as polar day (South Pole)', () => {
    expect(sunTimes('2026-10-15T00:00', '2026-10-16T00:00')).toBeNull()
  })
  it('accepts a sunset after midnight (McMurdo: 23:02 -> next day 00:12)', () => {
    expect(sunTimes('2026-10-20T03:18', '2026-10-21T00:12')).not.toBeNull()
  })
  it('handles null values', () => {
    expect(sunTimes(null, '2026-10-14T18:12')).toBeNull()
    expect(sunTimes('2026-10-14T07:11', null)).toBeNull()
  })
})
