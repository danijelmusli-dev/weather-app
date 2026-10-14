import { describe, expect, it } from 'vitest'
import { formatPrecipitation, formatTemp, formatWind } from './format'
import { celsiusToFahrenheit, kmhToMph, mmToInches } from './units'

describe('conversions', () => {
  it('converts temperature at known points', () => {
    expect(celsiusToFahrenheit(0)).toBe(32)
    expect(celsiusToFahrenheit(100)).toBe(212)
    expect(celsiusToFahrenheit(-40)).toBe(-40)
  })
  it('converts speed and length', () => {
    expect(kmhToMph(1.609344)).toBeCloseTo(1, 6)
    expect(mmToInches(25.4)).toBeCloseTo(1, 6)
  })
})

describe('unit-aware formatting', () => {
  it('formats temperature in both systems, rounding after conversion', () => {
    expect(formatTemp(13.1, 'metric')).toBe('13°')
    expect(formatTemp(13.1, 'imperial')).toBe('56°')
    expect(formatTemp(0, 'imperial')).toBe('32°')
    expect(formatTemp(-17.8, 'imperial')).toBe('0°') // -0.04 °F must not render "-0°"
  })
  it('formats wind', () => {
    expect(formatWind(3.4, 'metric')).toBe('3 km/h')
    expect(formatWind(50, 'imperial')).toBe('31 mph')
  })
  it('formats precipitation without float noise', () => {
    expect(formatPrecipitation(0, 'metric')).toBe('0 mm')
    expect(formatPrecipitation(0.30000000000000004, 'metric')).toBe('0.3 mm')
    expect(formatPrecipitation(25.4, 'imperial')).toBe('1.00 in')
  })
})
