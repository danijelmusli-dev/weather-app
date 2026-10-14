import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import realZagreb from '../test/msw/live/zagreb.json'
import { server } from '../test/msw/server'
import { getForecast } from './forecast'

// A payload captured from the real Open-Meteo API, so schema drift on their side
// or on ours shows up in tests instead of production.
describe('forecast contract (real captured payload)', () => {
  it('parses a real Open-Meteo response', async () => {
    server.use(
      http.get('https://api.open-meteo.com/v1/forecast', () => HttpResponse.json(realZagreb)),
    )
    const forecast = await getForecast(45.8144, 15.978)
    expect(forecast.timezone).toBe('Europe/Zagreb')
    expect(forecast.hourly).toHaveLength(24)
    expect(forecast.hourly[0].time.slice(0, 13)).toBe(forecast.current.time.slice(0, 13))
    expect(forecast.daily).toHaveLength(7)
  })
})
