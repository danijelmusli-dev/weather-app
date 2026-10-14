import { vi } from 'vitest'

type Success = (position: { coords: { latitude: number; longitude: number } }) => void
type Failure = (error: { code: number; message: string }) => void

export const PERMISSION_DENIED = 1
export const POSITION_UNAVAILABLE = 2
export const TIMEOUT = 3

type Impl = (success: Success, failure: Failure, options?: PositionOptions) => void

/** Installs a fake navigator.geolocation. Removed automatically after each test (see setup.ts). */
export function mockGeolocation(impl: Impl = () => {}) {
  const getCurrentPosition = vi.fn(impl)
  Object.defineProperty(navigator, 'geolocation', {
    value: { getCurrentPosition },
    configurable: true,
  })
  return getCurrentPosition
}
