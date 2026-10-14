import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/msw/server'
import { zagreb } from '../test/msw/fixtures'
import { searchPlaces } from './geocoding'
import { ApiError } from './http'

const GEOCODING_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search'

describe('searchPlaces', () => {
  it('returns validated places and sends an encoded, normalised query', async () => {
    let seen: URL | undefined
    server.use(
      http.get(GEOCODING_ENDPOINT, ({ request }) => {
        seen = new URL(request.url)
        return HttpResponse.json({ results: [zagreb] })
      }),
    )
    const places = await searchPlaces('  São   Paulo & co ')
    expect(places).toHaveLength(1)
    expect(seen?.searchParams.get('name')).toBe('São Paulo & co')
    expect(seen?.searchParams.get('count')).toBe('8')
  })

  it('returns [] when the API omits `results`', async () => {
    server.use(http.get(GEOCODING_ENDPOINT, () => HttpResponse.json({ generationtime_ms: 0.4 })))
    expect(await searchPlaces('zzzzzz')).toEqual([])
  })

  it('does not call the API for queries under 2 characters', async () => {
    let calls = 0
    server.use(
      http.get(GEOCODING_ENDPOINT, () => {
        calls++
        return HttpResponse.json({})
      }),
    )
    expect(await searchPlaces('z')).toEqual([])
    expect(await searchPlaces('   ')).toEqual([])
    expect(calls).toBe(0)
  })

  it('maps HTTP 500 to ApiError(http)', async () => {
    server.use(http.get(GEOCODING_ENDPOINT, () => new HttpResponse(null, { status: 500 })))
    await expect(searchPlaces('Zagreb')).rejects.toMatchObject({ kind: 'http', status: 500 })
  })

  it('maps HTTP 429 to ApiError(rate-limit)', async () => {
    server.use(http.get(GEOCODING_ENDPOINT, () => new HttpResponse(null, { status: 429 })))
    await expect(searchPlaces('Zagreb')).rejects.toMatchObject({ kind: 'rate-limit' })
  })

  it('maps network failure to ApiError(network)', async () => {
    server.use(http.get(GEOCODING_ENDPOINT, () => HttpResponse.error()))
    await expect(searchPlaces('Zagreb')).rejects.toMatchObject({ kind: 'network' })
  })

  it('maps non-JSON body to ApiError(invalid-response)', async () => {
    server.use(http.get(GEOCODING_ENDPOINT, () => new HttpResponse('<html>oops</html>')))
    await expect(searchPlaces('Zagreb')).rejects.toMatchObject({ kind: 'invalid-response' })
  })

  it('rejects payloads that fail schema validation', async () => {
    server.use(
      http.get(GEOCODING_ENDPOINT, () =>
        HttpResponse.json({ results: [{ id: 1, name: 'X', latitude: 999, longitude: 0 }] }),
      ),
    )
    await expect(searchPlaces('Zagreb')).rejects.toBeInstanceOf(ApiError)
  })

  it('rethrows AbortError when the caller aborts', async () => {
    server.use(
      http.get(GEOCODING_ENDPOINT, async () => {
        await delay(200)
        return HttpResponse.json({ results: [zagreb] })
      }),
    )
    const controller = new AbortController()
    const promise = searchPlaces('Zagreb', controller.signal)
    controller.abort()
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('searchPlaces timeout', () => {
  it('maps a request that exceeds the timeout to ApiError(timeout)', async () => {
    server.use(
      http.get(GEOCODING_ENDPOINT, async () => {
        await delay(300)
        return HttpResponse.json({ results: [zagreb] })
      }),
    )
    const { fetchJson } = await import('./http')
    const { geocodingResponseSchema } = await import('../lib/schemas')
    await expect(
      fetchJson(`${GEOCODING_ENDPOINT}?name=Zagreb`, geocodingResponseSchema, { timeoutMs: 50 }),
    ).rejects.toMatchObject({ kind: 'timeout' })
  })
})
