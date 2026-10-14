import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { makeForecastResponse } from '../test/msw/forecastFixture'
import { server } from '../test/msw/server'
import { getForecast, HOURLY_COUNT } from './forecast'

const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast'

function mockForecast(body: unknown, status = 200) {
  server.use(http.get(FORECAST_ENDPOINT, () => HttpResponse.json(body as object, { status })))
}

describe('getForecast', () => {
  it('requests 7 days, auto timezone and the expected fields', async () => {
    let seen: URL | undefined
    server.use(
      http.get(FORECAST_ENDPOINT, ({ request }) => {
        seen = new URL(request.url)
        return HttpResponse.json(makeForecastResponse())
      }),
    )
    await getForecast(45.81444, 15.97798)
    expect(seen?.searchParams.get('latitude')).toBe('45.8144')
    expect(seen?.searchParams.get('longitude')).toBe('15.9780')
    expect(seen?.searchParams.get('timezone')).toBe('auto')
    expect(seen?.searchParams.get('forecast_days')).toBe('7')
    expect(seen?.searchParams.get('current')).toContain('apparent_temperature')
  })

  it('maps current conditions to the domain model', async () => {
    mockForecast(makeForecastResponse())
    const { current, timezone } = await getForecast(45.8, 16)
    expect(timezone).toBe('Europe/Zagreb')
    expect(current).toMatchObject({
      temperature: 13.1,
      apparentTemperature: 12,
      humidity: 71,
      isDay: false,
      weatherCode: 2,
      windSpeed: 3.4,
      windDirection: 342,
    })
  })

  it('starts hourly at the current hour and returns 24 entries', async () => {
    mockForecast(makeForecastResponse())
    const { hourly } = await getForecast(45.8, 16)
    expect(hourly).toHaveLength(HOURLY_COUNT)
    expect(hourly[0].time).toBe('2026-10-14T20:00')
    expect(hourly[4].time).toBe('2026-10-15T00:00')
    expect(hourly[23].time).toBe('2026-10-15T19:00')
  })

  it('keeps null precipitation probabilities as null', async () => {
    mockForecast(makeForecastResponse())
    const { hourly, daily } = await getForecast(45.8, 16)
    expect(hourly.some((h) => h.precipitationProbability === null)).toBe(true)
    expect(daily[6].precipitationProbability).toBeNull()
  })

  it('returns 7 daily rows with sunrise and sunset', async () => {
    mockForecast(makeForecastResponse())
    const { daily } = await getForecast(45.8, 16)
    expect(daily).toHaveLength(7)
    expect(daily[0]).toMatchObject({
      date: '2026-10-14',
      temperatureMax: 16.9,
      sunrise: '2026-10-14T07:11',
    })
  })

  it('rejects out-of-range coordinates without calling the API', async () => {
    let calls = 0
    server.use(
      http.get(FORECAST_ENDPOINT, () => {
        calls++
        return HttpResponse.json(makeForecastResponse())
      }),
    )
    await expect(getForecast(91, 0)).rejects.toMatchObject({ kind: 'invalid-request' })
    await expect(getForecast(0, -181)).rejects.toMatchObject({ kind: 'invalid-request' })
    await expect(getForecast(Number.NaN, 0)).rejects.toMatchObject({ kind: 'invalid-request' })
    expect(calls).toBe(0)
  })

  it('maps the API 400 error body to ApiError(http) without leaking the reason', async () => {
    mockForecast(
      { error: true, reason: 'Latitude must be in range of -90 to 90°. Given: 999.0.' },
      400,
    )
    const error = await getForecast(45, 16).catch((e: unknown) => e)
    expect(error).toMatchObject({ kind: 'http', status: 400 })
    expect((error as Error).message).not.toContain('Latitude')
  })

  it('rejects hourly columns of unequal length', async () => {
    const data = makeForecastResponse()
    data.hourly.temperature_2m.pop()
    mockForecast(data)
    await expect(getForecast(45, 16)).rejects.toMatchObject({ kind: 'invalid-response' })
  })

  it('rejects daily columns of unequal length and an empty daily list', async () => {
    const uneven = makeForecastResponse()
    uneven.daily.sunrise.pop()
    mockForecast(uneven)
    await expect(getForecast(45, 16)).rejects.toMatchObject({ kind: 'invalid-response' })

    const empty = makeForecastResponse()
    for (const column of Object.values(empty.daily)) column.length = 0
    mockForecast(empty)
    await expect(getForecast(45, 16)).rejects.toMatchObject({ kind: 'invalid-response' })
  })

  it('rejects data where the current hour is missing from hourly', async () => {
    mockForecast(makeForecastResponse({ time: '2030-01-01T10:00' }))
    await expect(getForecast(45, 16)).rejects.toMatchObject({ kind: 'invalid-response' })
  })

  it('rejects out-of-range values (humidity 150)', async () => {
    mockForecast(makeForecastResponse({ relative_humidity_2m: 150 }))
    await expect(getForecast(45, 16)).rejects.toMatchObject({ kind: 'invalid-response' })
  })

  it('rejects null temperatures instead of rendering NaN', async () => {
    const data = makeForecastResponse() as unknown as { hourly: { temperature_2m: unknown[] } }
    data.hourly.temperature_2m[3] = null
    mockForecast(data)
    await expect(getForecast(45, 16)).rejects.toMatchObject({ kind: 'invalid-response' })
  })
})
