import type { Page } from '@playwright/test'

const CORS = { 'access-control-allow-origin': '*' }

const zagreb = {
  id: 3186886,
  name: 'Zagreb',
  latitude: 45.81444,
  longitude: 15.97798,
  country: 'Croatia',
  country_code: 'HR',
  admin1: 'City of Zagreb',
  timezone: 'Europe/Zagreb',
}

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
      ...current,
    },
    hourly: {
      time: hours,
      temperature_2m: hours.map(() => 11),
      weather_code: hours.map(() => 3),
      precipitation_probability: hours.map(() => 20),
      is_day: hours.map(() => 0),
    },
    daily: {
      time: days,
      weather_code: days.map(() => 3),
      temperature_2m_max: days.map(() => 17),
      temperature_2m_min: days.map(() => 7),
      sunrise: days.map((d) => `${d}T07:11`),
      sunset: days.map((d) => `${d}T18:12`),
      precipitation_probability_max: days.map(() => 10),
    },
  }
}

/** Replaces both Open-Meteo hosts with deterministic fixtures (no real network in tests). */
export async function mockWeatherApis(page: Page, current: Record<string, number> = {}) {
  await page.route('https://geocoding-api.open-meteo.com/**', (route) =>
    route.fulfill({ json: { results: [zagreb] }, headers: CORS }),
  )
  await page.route('https://api.open-meteo.com/**', (route) =>
    route.fulfill({ json: forecastBody(current), headers: CORS }),
  )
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
