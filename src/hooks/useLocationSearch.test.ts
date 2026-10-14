import { renderHook, waitFor } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/msw/server'
import { zagreb } from '../test/msw/fixtures'
import { useLocationSearch } from './useLocationSearch'

const ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search'

describe('useLocationSearch', () => {
  it('stays idle for short input', async () => {
    const { result } = renderHook(() => useLocationSearch('z'))
    await new Promise((r) => setTimeout(r, 400))
    expect(result.current.status).toBe('idle')
  })

  it('debounces then returns results', async () => {
    let calls = 0
    server.use(
      http.get(ENDPOINT, () => {
        calls++
        return HttpResponse.json({ results: [zagreb] })
      }),
    )
    const { result, rerender } = renderHook(({ q }) => useLocationSearch(q), {
      initialProps: { q: 'Z' },
    })
    rerender({ q: 'Za' })
    rerender({ q: 'Zag' })
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.results[0].name).toBe('Zagreb')
    expect(calls).toBe(1)
  })

  it('never lets a slow stale response overwrite a newer one', async () => {
    server.use(
      http.get(ENDPOINT, async ({ request }) => {
        const name = new URL(request.url).searchParams.get('name')
        if (name === 'Zag') {
          await delay(700)
          return HttpResponse.json({ results: [{ ...zagreb, id: 1, name: 'STALE' }] })
        }
        return HttpResponse.json({ results: [{ ...zagreb, id: 2, name: 'Zagreb' }] })
      }),
    )
    const { result, rerender } = renderHook(({ q }) => useLocationSearch(q), {
      initialProps: { q: 'Zag' },
    })
    await new Promise((r) => setTimeout(r, 400)) // 'Zag' request now in flight
    rerender({ q: 'Zagr' })
    await waitFor(() => expect(result.current.status).toBe('success'))
    await new Promise((r) => setTimeout(r, 800))
    expect(result.current.query).toBe('Zagr')
    expect(result.current.results[0].name).toBe('Zagreb')
  })

  it('reports errors as state, not exceptions', async () => {
    server.use(http.get(ENDPOINT, () => new HttpResponse(null, { status: 503 })))
    const { result } = renderHook(() => useLocationSearch('Zagreb'))
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error?.kind).toBe('http')
  })
})
