import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { readStored, removeStored, writeStored } from './storage'
import { unitsSchema } from './units'

afterEach(() => vi.restoreAllMocks())

describe('storage', () => {
  it('round-trips a valid value under a namespaced key', () => {
    expect(writeStored('units', 'imperial')).toBe(true)
    expect(localStorage.getItem('weather-card:units')).toBe('"imperial"')
    expect(readStored('units', unitsSchema, 'metric')).toBe('imperial')
  })

  it('returns the fallback when nothing is stored', () => {
    expect(readStored('units', unitsSchema, 'metric')).toBe('metric')
  })

  it('discards and removes a value that fails validation (tampering)', () => {
    localStorage.setItem('weather-card:units', '"kelvin"')
    expect(readStored('units', unitsSchema, 'metric')).toBe('metric')
    expect(localStorage.getItem('weather-card:units')).toBeNull()
  })

  it('discards and removes corrupt JSON', () => {
    localStorage.setItem('weather-card:units', '{not json')
    expect(readStored('units', unitsSchema, 'metric')).toBe('metric')
    expect(localStorage.getItem('weather-card:units')).toBeNull()
  })

  it('ignores oversized values without parsing them', () => {
    localStorage.setItem('weather-card:units', JSON.stringify('x'.repeat(30_000)))
    expect(readStored('units', z.string(), 'fallback')).toBe('fallback')
    expect(localStorage.getItem('weather-card:units')).toBeNull()
  })

  it('refuses to write oversized values', () => {
    expect(writeStored('big', 'x'.repeat(30_000))).toBe(false)
    expect(localStorage.getItem('weather-card:big')).toBeNull()
  })

  it('never throws when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    expect(readStored('units', unitsSchema, 'metric')).toBe('metric')
    expect(writeStored('units', 'imperial')).toBe(false)
    expect(() => removeStored('units')).not.toThrow()
  })
})
