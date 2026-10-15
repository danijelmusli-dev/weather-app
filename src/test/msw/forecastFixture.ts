import type { ForecastResponse } from '../../lib/schemas'

const pad = (n: number) => String(n).padStart(2, '0')

/** Builds a payload shaped like the real API: 7 days, hourly from 00:00 of day one. */
export function makeForecastResponse(
  overrides: Partial<ForecastResponse['current']> = {},
): ForecastResponse {
  const days = Array.from({ length: 7 }, (_, i) => `2026-10-${pad(14 + i)}`)
  const hourlyTimes = days.flatMap((day) =>
    Array.from({ length: 24 }, (_, h) => `${day}T${pad(h)}:00`),
  )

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
      ...overrides,
    },
    hourly: {
      time: hourlyTimes,
      temperature_2m: hourlyTimes.map((_, i) => 10 + (i % 24) / 2),
      weather_code: hourlyTimes.map(() => 3),
      precipitation_probability: hourlyTimes.map((_, i) => (i % 5 === 0 ? null : 20)),
      is_day: hourlyTimes.map((_, i) => (i % 24 >= 7 && i % 24 < 18 ? 1 : 0)),
    },
    daily: {
      time: days,
      weather_code: [61, 3, 45, 45, 3, 1, 45],
      temperature_2m_max: [16.9, 18.4, 17.5, 16.2, 17, 17.5, 17.4],
      temperature_2m_min: [6.8, 8.4, 7.7, 5.9, 7.6, 6.7, 3.3],
      sunrise: days.map((d) => `${d}T07:11`),
      sunset: days.map((d) => `${d}T18:12`),
      precipitation_probability_max: [15, 0, 0, 0, 0, 5, null],
    },
  }
}
