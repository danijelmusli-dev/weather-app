import { act, renderHook, waitFor } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { makeForecastResponse } from '../test/msw/forecastFixture'
import { server } from '../test/msw/server'
import { useWeather } from './useWeather'

const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast'
const zagrebCoords = { latitude: 45.81444, longitude: 15.97798 }

describe('useWeather', () => {
  it('is idle without coordinates and does not fetch', () => {
    const { result } = renderHook(() => useWeather(null))
    expect(result.current.status).toBe('idle')
  })

  it('loads then exposes the forecast', async () => {
    server.use(http.get(FORECAST_ENDPOINT, () => HttpResponse.json(makeForecastResponse())))
    const { result } = renderHook(() => useWeather(zagrebCoords))
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.forecast?.daily).toHaveLength(7)
  })

  it('shows loading immediately when the place changes and ignores the stale response', async () => {
    server.use(
      http.get(FORECAST_ENDPOINT, async ({ request }) => {
        const lat = new URL(request.url).searchParams.get('latitude')
        if (lat === '10.0000') {
          await delay(300)
          return HttpResponse.json(makeForecastResponse({ temperature_2m: 99 }))
        }
        return HttpResponse.json(makeForecastResponse({ temperature_2m: 5 }))
      }),
    )
    const { result, rerender } = renderHook(({ c }) => useWeather(c), {
      initialProps: { c: { latitude: 10, longitude: 10 } },
    })
    rerender({ c: { latitude: 20, longitude: 20 } })
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('success'))
    await new Promise((r) => setTimeout(r, 400))
    expect(result.current.forecast?.current.temperature).toBe(5)
  })

  it('reports an error and recovers on retry', async () => {
    let fail = true
    server.use(
      http.get(FORECAST_ENDPOINT, () =>
        fail ? new HttpResponse(null, { status: 503 }) : HttpResponse.json(makeForecastResponse()),
      ),
    )
    const { result } = renderHook(() => useWeather(zagrebCoords))
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error?.kind).toBe('http')

    fail = false
    act(() => result.current.retry())
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('success'))
  })
})
