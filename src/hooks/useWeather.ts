import { useCallback, useEffect, useState } from 'react'
import { getForecast } from '../api/forecast'
import { ApiError, isAbortError } from '../api/http'
import type { Forecast } from '../lib/schemas'

export type WeatherStatus = 'idle' | 'loading' | 'success' | 'error'

export interface Coordinates {
  latitude: number
  longitude: number
}

interface Settled {
  key: string
  forecast: Forecast | null
  error: ApiError | null
}

/**
 * Fetches the forecast for a set of coordinates. Status is derived during render
 * from the key of the last settled request, so switching places shows "loading"
 * immediately and a response for a previous place is never displayed.
 */
export function useWeather(coords: Coordinates | null) {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<Settled | null>(null)

  const latitude = coords?.latitude
  const longitude = coords?.longitude
  const key = coords ? `${latitude},${longitude},${attempt}` : ''

  useEffect(() => {
    if (latitude === undefined || longitude === undefined) return
    const controller = new AbortController()

    getForecast(latitude, longitude, controller.signal)
      .then((forecast) => setSettled({ key, forecast, error: null }))
      .catch((error: unknown) => {
        if (isAbortError(error)) return
        const apiError =
          error instanceof ApiError ? error : new ApiError('network', 'Unexpected error')
        setSettled({ key, forecast: null, error: apiError })
      })

    return () => controller.abort()
  }, [key, latitude, longitude])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  if (!coords) return { status: 'idle' as WeatherStatus, forecast: null, error: null, retry }
  if (settled?.key !== key) {
    return { status: 'loading' as WeatherStatus, forecast: null, error: null, retry }
  }
  return {
    status: (settled.error ? 'error' : 'success') as WeatherStatus,
    forecast: settled.forecast,
    error: settled.error,
    retry,
  }
}

export type WeatherResult = ReturnType<typeof useWeather>
