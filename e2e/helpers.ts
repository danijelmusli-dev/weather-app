import type { Page } from '@playwright/test'

const CORS = { 'access-control-allow-origin': '*' }

export const zagreb = {
  id: 3186886,
  name: 'Zagreb',
  latitude: 45.81444,
  longitude: 15.97798,
  country: 'Croatia',
  country_code: 'HR',
  admin1: 'City of Zagreb',
  timezone: 'Europe/Zagreb',
}

export const zagrebSerbia = {
  id: 7000001,
  name: 'Zagreb',
  latitude: 44.5,
  longitude: 20.5,
  country: 'Serbia',
  country_code: 'RS',
  admin1: 'Central Serbia',
  timezone: 'Europe/Belgrade',
}

export const placeNamed = (id: number, name: string, latitude = 10 + id) => ({
  id,
  name,
  latitude,
  longitude: 20,
  country: 'Testland',
  country_code: 'TL',
  admin1: 'Test Region',
  timezone: 'Europe/Zagreb',
})

const pad = (n: number) => String(n).padStart(2, '0')

export function forecastBody(current: Record<string, number> = {}) {
  const days = Array.from({ length: 7 }, (_, i) => `2026-10-${pad(14 + i)}`)
  const hours = days.flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${pad(h)}:00`))
  return {
    timezone: 'Europe/Zagreb',
    utc_offset_seconds: 7200,
    current: {
      time: '2026-10-14T20:15',
      temperature_2m: 13.1,
      apparent_temperature: 12,
      relative_humidity_2m: 71,
      is_day: 0,
      weather_code: 2,
      wind_speed_10m: 3.4,
      wind_direction_10m: 342,
      precipitation: 0,
      cloud_cover: 40,
      ...current,
    },
    hourly: {
      time: hours,
      // A day-shaped curve so charts are exercised with real variation.
      temperature_2m: hours.map((_, i) => 8 + 6 * Math.sin((((i % 24) - 6) / 24) * 2 * Math.PI)),
      weather_code: hours.map(() => 3),
      precipitation_probability: hours.map((_, i) => (i % 7 === 0 ? 60 : 20)),
      is_day: hours.map((_, i) => (i % 24 >= 7 && i % 24 < 18 ? 1 : 0)),
    },
    daily: {
      time: days,
      weather_code: [61, 3, 45, 2, 0, 71, 95],
      temperature_2m_max: [17, 18, 15, 16, 20, 4, 14],
      temperature_2m_min: [7, 8, 9, 6, 9, -3, 5],
      sunrise: days.map((d) => `${d}T07:11`),
      sunset: days.map((d) => `${d}T18:12`),
      precipitation_probability_max: [15, 0, 5, 0, 0, 80, 90],
    },
  }
}

export interface ApiMock {
  /** Places the geocoding API returns (default: Zagreb). */
  places?: object[]
  /** Overrides for the `current` block of the forecast. */
  current?: Record<string, number>
  /** Per-latitude overrides, e.g. to make two places look different. */
  currentByLatitude?: (latitude: number) => Record<string, number>
  geocodingStatus?: number
  forecastStatus?: number
  /** Raw body to send instead of valid JSON (e.g. malformed payloads). */
  forecastBody?: unknown
  forecastDelayMs?: number
}

export interface ApiRecorder {
  geocoding: URL[]
  forecast: URL[]
}

/** Replaces both Open-Meteo hosts with deterministic fixtures and records every request. */
export async function mockApis(page: Page, mock: ApiMock = {}): Promise<ApiRecorder> {
  const recorder: ApiRecorder = { geocoding: [], forecast: [] }

  await page.route('https://geocoding-api.open-meteo.com/**', (route) => {
    recorder.geocoding.push(new URL(route.request().url()))
    if (mock.geocodingStatus) return route.fulfill({ status: mock.geocodingStatus, headers: CORS })
    return route.fulfill({ json: { results: mock.places ?? [zagreb] }, headers: CORS })
  })

  await page.route('https://api.open-meteo.com/**', async (route) => {
    const url = new URL(route.request().url())
    recorder.forecast.push(url)
    if (mock.forecastDelayMs) await new Promise((r) => setTimeout(r, mock.forecastDelayMs))
    if (mock.forecastStatus) return route.fulfill({ status: mock.forecastStatus, headers: CORS })
    const latitude = Number(url.searchParams.get('latitude'))
    const current = { ...mock.current, ...mock.currentByLatitude?.(latitude) }
    return route.fulfill({ json: mock.forecastBody ?? forecastBody(current), headers: CORS })
  })

  return recorder
}

/** Kept for the security specs: one Zagreb result, optional current-conditions overrides. */
export async function mockWeatherApis(page: Page, current: Record<string, number> = {}) {
  await mockApis(page, { current })
}

/** Records every CSP violation the browser reports, from before the page's own code runs. */
export async function recordCspViolations(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __violations: string[] }
    w.__violations = []
    document.addEventListener('securitypolicyviolation', (event) => {
      w.__violations.push(`${event.violatedDirective} ${event.blockedURI}`)
    })
  })
  return () => page.evaluate(() => (window as unknown as { __violations: string[] }).__violations)
}

/**
 * A forecast that is self-consistent, like a real API response: the hourly curve passes through
 * the current temperature, each day's high and low come from that day's hourly values, and
 * the day's icon matches the current weather. Use it wherever a screenshot is judged by eye.
 */
export function coherentBody(current: Record<string, number>, time: string) {
  const body = forecastBody(current)
  body.current.time = time
  const hour = Number(time.slice(11, 13))
  const shift = body.current.temperature_2m - body.hourly.temperature_2m[hour]
  body.hourly.temperature_2m = body.hourly.temperature_2m.map((t) => t + shift)
  const day = (d: number) => body.hourly.temperature_2m.slice(d * 24, d * 24 + 24)
  body.daily.temperature_2m_max = body.daily.time.map((_, d) => Math.max(...day(d)))
  body.daily.temperature_2m_min = body.daily.time.map((_, d) => Math.min(...day(d)))
  body.hourly.weather_code = body.hourly.weather_code.map(() => body.current.weather_code)
  body.daily.weather_code = body.daily.weather_code.map((c, i) =>
    i === 0 ? body.current.weather_code : c,
  )
  return body
}
