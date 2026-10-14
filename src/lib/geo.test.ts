import { describe, expect, it } from 'vitest'
import { roundCoordinate, toSafeCoordinates } from './geo'

describe('geo helpers', () => {
  it('rounds to 2 decimals (~1 km)', () => {
    expect(roundCoordinate(45.814437)).toBe(45.81)
    expect(roundCoordinate(-15.97798)).toBe(-15.98)
  })
  it('returns rounded coordinates for plausible input', () => {
    expect(toSafeCoordinates(45.814437, 15.977981)).toEqual({ latitude: 45.81, longitude: 15.98 })
  })
  it.each([
    [91, 0],
    [0, 181],
    [Number.NaN, 0],
    [0, Number.POSITIVE_INFINITY],
  ])('rejects implausible coordinates (%s, %s)', (lat, lon) => {
    expect(toSafeCoordinates(lat, lon)).toBeNull()
  })
})
