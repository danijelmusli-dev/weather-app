import { describe, expect, it } from 'vitest'
import { formatTemp } from './format'
import { celsiusToFahrenheit } from './units'

describe('conversions', () => {
  it('converts temperature at known points', () => {
    expect(celsiusToFahrenheit(0)).toBe(32)
    expect(celsiusToFahrenheit(100)).toBe(212)
    expect(celsiusToFahrenheit(-40)).toBe(-40)
  })
})

describe('unit-aware formatting', () => {
  it('formats temperature in both systems, rounding after conversion', () => {
    expect(formatTemp(13.1, 'metric')).toBe('13°')
    expect(formatTemp(13.1, 'imperial')).toBe('56°')
    expect(formatTemp(0, 'imperial')).toBe('32°')
    expect(formatTemp(-17.8, 'imperial')).toBe('0°') // -0.04 °F must not render "-0°"
  })
})
