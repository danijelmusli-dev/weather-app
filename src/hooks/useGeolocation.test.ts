import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  mockGeolocation,
  PERMISSION_DENIED,
  POSITION_UNAVAILABLE,
  TIMEOUT,
} from '../test/geolocation'
import { useGeolocation } from './useGeolocation'

describe('useGeolocation', () => {
  it('reports unsupported browsers', async () => {
    const { result } = renderHook(() => useGeolocation())
    expect(result.current.supported).toBe(false)
    let coords: unknown
    await act(async () => {
      coords = await result.current.locate()
    })
    expect(coords).toBeNull()
    expect(result.current.error).toBe('unsupported')
  })

  it('resolves rounded coordinates and asks for a low-accuracy fix', async () => {
    const spy = mockGeolocation((ok) =>
      ok({ coords: { latitude: 45.814437, longitude: 15.977981 } }),
    )
    const { result } = renderHook(() => useGeolocation())
    let coords: unknown
    await act(async () => {
      coords = await result.current.locate()
    })
    expect(coords).toEqual({ latitude: 45.81, longitude: 15.98 })
    expect(result.current.status).toBe('idle')
    expect(spy.mock.calls[0][2]).toMatchObject({ enableHighAccuracy: false })
  })

  it.each([
    [PERMISSION_DENIED, 'denied'],
    [POSITION_UNAVAILABLE, 'unavailable'],
    [TIMEOUT, 'timeout'],
  ])('maps error code %i to %s', async (code, kind) => {
    mockGeolocation((_ok, fail) => fail({ code, message: 'x' }))
    const { result } = renderHook(() => useGeolocation())
    let coords: unknown = 'unset'
    await act(async () => {
      coords = await result.current.locate()
    })
    expect(coords).toBeNull()
    expect(result.current.status).toBe('error')
    expect(result.current.error).toBe(kind)
  })

  it('treats implausible browser coordinates as unavailable', async () => {
    mockGeolocation((ok) => ok({ coords: { latitude: 500, longitude: 0 } }))
    const { result } = renderHook(() => useGeolocation())
    await act(async () => {
      await result.current.locate()
    })
    expect(result.current.error).toBe('unavailable')
  })

  it('ignores the result of a cancelled lookup', async () => {
    let succeed: (() => void) | undefined
    mockGeolocation((ok) => {
      succeed = () => ok({ coords: { latitude: 10, longitude: 10 } })
    })
    const { result } = renderHook(() => useGeolocation())
    let pending: Promise<unknown> = Promise.resolve()
    act(() => {
      pending = result.current.locate()
    })
    expect(result.current.status).toBe('locating')
    act(() => result.current.cancel())
    expect(result.current.status).toBe('idle')
    await act(async () => {
      succeed?.()
      expect(await pending).toBeNull()
    })
    expect(result.current.status).toBe('idle')
  })

  it('ignores a late browser answer after the lookup already failed', async () => {
    let late: (() => void) | undefined
    mockGeolocation((ok) => {
      late = () => ok({ coords: { latitude: 10, longitude: 10 } })
    })
    vi.useFakeTimers()
    try {
      const { result } = renderHook(() => useGeolocation())
      let pending: Promise<unknown> = Promise.resolve()
      act(() => {
        pending = result.current.locate()
      })
      await act(async () => {
        vi.advanceTimersByTime(15_000)
        await pending
      })
      expect(result.current.error).toBe('timeout')
      act(() => late?.())
      expect(result.current.status).toBe('error')
      expect(result.current.error).toBe('timeout')
    } finally {
      vi.useRealTimers()
    }
  })

  describe('permission prompt never answered', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    it('gives up after the guard timeout so the button cannot stay stuck', async () => {
      mockGeolocation(() => {}) // browser never calls back
      const { result } = renderHook(() => useGeolocation())
      let pending: Promise<unknown> = Promise.resolve()
      act(() => {
        pending = result.current.locate()
      })
      expect(result.current.status).toBe('locating')
      await act(async () => {
        vi.advanceTimersByTime(15_000)
        expect(await pending).toBeNull()
      })
      expect(result.current.status).toBe('error')
      expect(result.current.error).toBe('timeout')
    })
  })
})
