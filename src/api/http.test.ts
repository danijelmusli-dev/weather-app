import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { server } from '../test/msw/server'
import { fetchJson, MAX_BODY_CHARS } from './http'

const schema = z.object({ ok: z.boolean() })
const GOOD = 'https://api.open-meteo.com/v1/forecast'

afterEach(() => vi.restoreAllMocks())

describe('fetchJson request hardening', () => {
  it.each([
    'https://evil.example/v1/forecast',
    'http://api.open-meteo.com/v1/forecast', // downgrade to plain http
    'https://api.open-meteo.com.evil.example/v1/forecast', // look-alike host
    'https://user:pw@evil.example@api.open-meteo.com/',
    'javascript:alert(1)',
    'data:application/json,{"ok":true}',
    '/relative/path',
    '',
  ])('refuses to request %j and never calls fetch', async (url) => {
    const spy = vi.spyOn(globalThis, 'fetch')
    await expect(fetchJson(url, schema)).rejects.toMatchObject({ kind: 'invalid-request' })
    expect(spy).not.toHaveBeenCalled()
  })

  it('sends no credentials or referrer and refuses redirects', async () => {
    server.use(http.get(GOOD, () => HttpResponse.json({ ok: true })))
    const spy = vi.spyOn(globalThis, 'fetch')
    await fetchJson(GOOD, schema)
    expect(spy.mock.calls[0][1]).toMatchObject({
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    })
  })

  it('does not follow a redirect to another origin', async () => {
    let evilHit = false
    server.use(
      http.get(
        GOOD,
        () =>
          new HttpResponse(null, { status: 302, headers: { Location: 'https://evil.example/' } }),
      ),
      http.get('https://evil.example/', () => {
        evilHit = true
        return HttpResponse.json({ ok: true })
      }),
    )
    await expect(fetchJson(GOOD, schema)).rejects.toMatchObject({ name: 'ApiError' })
    expect(evilHit).toBe(false)
  })

  it('rejects an oversized body instead of parsing it', async () => {
    server.use(
      http.get(GOOD, () => HttpResponse.text(`{"ok":true,"pad":"${'x'.repeat(MAX_BODY_CHARS)}"}`)),
    )
    await expect(fetchJson(GOOD, schema)).rejects.toMatchObject({ kind: 'invalid-response' })
  })

  it('rejects a response that declares an oversized body', async () => {
    server.use(
      http.get(GOOD, () =>
        HttpResponse.json(
          { ok: true },
          { headers: { 'Content-Length': String(MAX_BODY_CHARS + 1) } },
        ),
      ),
    )
    await expect(fetchJson(GOOD, schema)).rejects.toMatchObject({ kind: 'invalid-response' })
  })

  it('maps a body that fails while being read to a network error', async () => {
    const broken = new ReadableStream({
      start(controller) {
        controller.error(new Error('connection reset'))
      },
    })
    server.use(http.get(GOOD, () => new HttpResponse(broken, { status: 200 })))
    await expect(fetchJson(GOOD, schema)).rejects.toMatchObject({ kind: 'network' })
  })

  it('ignores unexpected extra fields and prototype-pollution payloads', async () => {
    server.use(
      http.get(GOOD, () =>
        HttpResponse.text(
          '{"ok":true,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}',
        ),
      ),
    )
    const result = await fetchJson(GOOD, schema)
    expect(result).toEqual({ ok: true })
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })
})
