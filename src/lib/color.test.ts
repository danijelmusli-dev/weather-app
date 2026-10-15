import { describe, expect, it } from 'vitest'
import { contrast, hexToHsl, hexToRgb, hslToHex, luminance, mix, pullHue, rgbToHex } from './color'

describe('colour maths', () => {
  it('round-trips hex through rgb and hsl', () => {
    for (const hex of ['#1c6fe0', '#0c9a5f', '#ffffff', '#000000', '#e0561f', '#808080']) {
      expect(rgbToHex(hexToRgb(hex))).toBe(hex)
      const back = hslToHex(hexToHsl(hex))
      const [a, b] = [hexToRgb(hex), hexToRgb(back)]
      for (let i = 0; i < 3; i++) expect(Math.abs(a[i] - b[i])).toBeLessThanOrEqual(1)
    }
  })
  it('reads known hues', () => {
    expect(hexToHsl('#ff0000')[0]).toBeCloseTo(0)
    expect(hexToHsl('#00ff00')[0]).toBeCloseTo(120)
    expect(hexToHsl('#0000ff')[0]).toBeCloseTo(240)
  })
  it('mixes linearly', () => {
    expect(mix([0, 0, 0], [100, 200, 50], 0.5)).toEqual([50, 100, 25])
  })
  it('matches the WCAG reference contrast values', () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 0)
    expect(contrast([255, 255, 255], [255, 255, 255])).toBeCloseTo(1, 5)
    expect(luminance([255, 255, 255])).toBeCloseTo(1, 5)
  })
  it('pulls hues the short way round the wheel', () => {
    expect(pullHue(350, 10, 0.5)).toBeCloseTo(360)
    expect(pullHue(10, 350, 0.5)).toBeCloseTo(0)
    expect(pullHue(100, 200, 1)).toBeCloseTo(200)
  })
  it('clamps channel values when writing hex', () => {
    expect(rgbToHex([300, -20, 128])).toBe('#ff0080')
  })
})
