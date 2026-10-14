import { useCallback, useRef, useState } from 'react'
import { toSafeCoordinates } from '../lib/geo'
import type { Coordinates } from './useWeather'

export type GeolocationErrorKind = 'unsupported' | 'denied' | 'unavailable' | 'timeout'
export type GeolocationStatus = 'idle' | 'locating' | 'error'

const POSITION_TIMEOUT_MS = 10_000
// The browser's own `timeout` does not count time spent on the permission prompt,
// so an ignored prompt would leave the button stuck. This guard always ends the wait.
const GUARD_MS = 15_000

/**
 * One-shot "where am I" lookup. The position is never stored: it is rounded,
 * handed to the caller, and forgotten. `cancel()` makes any pending lookup a no-op.
 */
export function useGeolocation() {
  const [status, setStatus] = useState<GeolocationStatus>('idle')
  const [error, setError] = useState<GeolocationErrorKind | null>(null)
  const requestId = useRef(0)
  const supported = typeof navigator !== 'undefined' && 'geolocation' in navigator

  const locate = useCallback((): Promise<Coordinates | null> => {
    const id = ++requestId.current

    return new Promise((resolve) => {
      let done = false
      const fail = (kind: GeolocationErrorKind) => {
        if (done) return
        done = true
        clearTimeout(timer)
        if (requestId.current === id) {
          setStatus('error')
          setError(kind)
        }
        resolve(null)
      }
      const succeed = (latitude: number, longitude: number) => {
        if (done) return
        const coords = toSafeCoordinates(latitude, longitude)
        if (!coords) return fail('unavailable')
        done = true
        clearTimeout(timer)
        if (requestId.current !== id) return resolve(null)
        setStatus('idle')
        setError(null)
        resolve(coords)
      }

      const timer = setTimeout(() => fail('timeout'), GUARD_MS)
      if (!supported) return fail('unsupported')

      setStatus('locating')
      setError(null)
      navigator.geolocation.getCurrentPosition(
        (position) => succeed(position.coords.latitude, position.coords.longitude),
        (failure) =>
          fail(failure.code === 1 ? 'denied' : failure.code === 3 ? 'timeout' : 'unavailable'),
        { enableHighAccuracy: false, timeout: POSITION_TIMEOUT_MS, maximumAge: 300_000 },
      )
    })
  }, [supported])

  /** Abandons a pending lookup and clears any location error. */
  const cancel = useCallback(() => {
    requestId.current++
    setStatus('idle')
    setError(null)
  }, [])

  return { supported, status, error, locate, cancel }
}
