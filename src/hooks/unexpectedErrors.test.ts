import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

// Anything other than an ApiError (a bug, a library throwing) must still end as a
// handled error state, never as an unhandled rejection or a stuck spinner.
vi.mock('../api/forecast', () => ({ getForecast: vi.fn().mockRejectedValue(new Error('boom')) }))
vi.mock('../api/geocoding', () => ({ searchPlaces: vi.fn().mockRejectedValue(new Error('boom')) }))

const { useWeather } = await import('./useWeather')
const { useLocationSearch } = await import('./useLocationSearch')

describe('unexpected errors', () => {
  it('useWeather turns a non-API error into a generic network error', async () => {
    const { result } = renderHook(() => useWeather({ latitude: 1, longitude: 2 }))
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toMatchObject({ kind: 'network' })
    expect(result.current.error?.message).not.toContain('boom')
  })

  it('useLocationSearch turns a non-API error into a generic network error', async () => {
    const { result } = renderHook(() => useLocationSearch('Zagreb'))
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toMatchObject({ kind: 'network' })
    expect(result.current.error?.message).not.toContain('boom')
  })
})
