import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { EventEmitter } from 'node:events'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { server } from './msw/server'

// MSW 3 serves every mocked HTTPS response over one shared mock socket and adds a listener each
// time, so a long test run passes Node's default of 10. It is bookkeeping, not a leak.
EventEmitter.defaultMaxListeners = 100

// jsdom has no canvas. The particle canvas simply does nothing here; its logic is tested directly.
HTMLCanvasElement.prototype.getContext = () => null

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
  Reflect.deleteProperty(navigator, 'geolocation')
  server.resetHandlers()
})
afterAll(() => server.close())
