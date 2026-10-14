import { describe, expect, it } from 'vitest'
import { celestialPosition, SKIES, skyFor, skyVars, type SkyKey } from './sky'

type RGB = [number, number, number]

const rgb = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const mix = (a: RGB, b: RGB, amountOfB: number): RGB => [
  a[0] * (1 - amountOfB) + b[0] * amountOfB,
  a[1] * (1 - amountOfB) + b[1] * amountOfB,
  a[2] * (1 - amountOfB) + b[2] * amountOfB,
]
const luminance = ([r, g, b]: RGB) => {
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}
const contrast = (a: RGB, b: RGB) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const WHITE: RGB = [255, 255, 255]
// Must match the CSS: secondary text is white at 86%, the glass sheen adds up to 12% white,
// and cloud / fog / snow layers can lighten the sky behind the glass by up to 18%.
const SECONDARY_TEXT_ALPHA = 0.86
const SHEEN = 0.12
const LAYER_LIGHTENING = 0.18
const CHIP_EXTRA_ALPHA = 0.2

const keys = Object.keys(SKIES) as SkyKey[]

function glassOver(key: SkyKey, backdrop: RGB, alpha: number): RGB {
  const sky = SKIES[key]
  const lightened = sky.layers.some((l) => ['clouds', 'fog', 'snow'].includes(l))
    ? mix(backdrop, WHITE, LAYER_LIGHTENING)
    : backdrop
  const glass = mix(lightened, rgb(sky.tint), alpha)
  return mix(glass, WHITE, SHEEN)
}

describe('sky palettes keep text readable (WCAG AA)', () => {
  it.each(keys)('%s: text on the glass card, over the lightest part of the sky', (key) => {
    const sky = SKIES[key]
    const lightest = luminance(rgb(sky.top)) > luminance(rgb(sky.bottom)) ? sky.top : sky.bottom
    const surface = glassOver(key, rgb(lightest), sky.alpha)
    const secondary = mix(surface, WHITE, SECONDARY_TEXT_ALPHA)
    expect(contrast(WHITE, surface), 'primary text').toBeGreaterThanOrEqual(4.5)
    expect(contrast(secondary, surface), 'secondary text').toBeGreaterThanOrEqual(4.5)
  })

  it.each(keys)('%s: text on floating chips (recents, footer, controls)', (key) => {
    const sky = SKIES[key]
    const chipAlpha = Math.min(0.85, sky.alpha + CHIP_EXTRA_ALPHA)
    const lightest = luminance(rgb(sky.top)) > luminance(rgb(sky.bottom)) ? sky.top : sky.bottom
    const surface = glassOver(key, rgb(lightest), chipAlpha)
    expect(contrast(WHITE, surface)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(keys)('%s: header text sits directly on the top of the sky', (key) => {
    const top = rgb(SKIES[key].top)
    expect(contrast(WHITE, top)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('skyFor', () => {
  it.each([
    [0, true, 'clear-day'],
    [0, false, 'clear-night'],
    [3, true, 'cloudy-day'],
    [45, false, 'fog-night'],
    [63, true, 'rain-day'],
    [75, false, 'snow-night'],
    [95, true, 'storm-day'],
    [42, true, 'cloudy-day'], // unknown code falls back to cloudy
  ])('code %i day=%s -> %s', (code, isDay, expected) => {
    expect(skyFor(code, isDay)).toBe(expected)
  })
  it('every returned key has a palette', () => {
    for (let code = 0; code <= 99; code++) {
      for (const isDay of [true, false]) expect(SKIES[skyFor(code, isDay)]).toBeDefined()
    }
  })
})

describe('celestialPosition', () => {
  const rise = '2026-10-14T07:00'
  const set = '2026-10-14T19:00'
  it('sun starts low on the left, peaks mid-way, and ends low on the right', () => {
    const morning = celestialPosition('2026-10-14T07:00', rise, set, true)
    const noon = celestialPosition('2026-10-14T13:00', rise, set, true)
    const evening = celestialPosition('2026-10-14T19:00', rise, set, true)
    expect(morning.left).toBeLessThan(noon.left)
    expect(noon.left).toBeLessThan(evening.left)
    expect(noon.top).toBeLessThan(morning.top)
    expect(noon.top).toBeLessThan(evening.top)
  })
  it('moon travels the night arc, including after midnight', () => {
    const evening = celestialPosition('2026-10-14T20:00', rise, set, false)
    const late = celestialPosition('2026-10-15T01:00', rise, set, false)
    const dawn = celestialPosition('2026-10-14T05:00', rise, set, false)
    expect(evening.left).toBeLessThan(late.left)
    expect(late.left).toBeLessThan(dawn.left)
  })
  it('falls back to a fixed spot when there are no real sun times (polar)', () => {
    const polar = celestialPosition(
      '2026-10-14T12:00',
      '2026-10-14T00:00',
      '2026-10-14T00:00',
      true,
    )
    expect(polar).toEqual(celestialPosition('2026-10-14T03:00', null, null, false))
  })
  it('always stays inside the viewport', () => {
    for (const hour of [0, 3, 6, 9, 12, 15, 18, 21, 23]) {
      const time = `2026-10-14T${String(hour).padStart(2, '0')}:00`
      for (const isDay of [true, false]) {
        const p = celestialPosition(time, rise, set, isDay)
        expect(p.left).toBeGreaterThanOrEqual(0)
        expect(p.left).toBeLessThanOrEqual(100)
        expect(p.top).toBeGreaterThanOrEqual(0)
        expect(p.top).toBeLessThanOrEqual(100)
      }
    }
  })
})

describe('skyVars', () => {
  it('exposes the palette as CSS custom properties', () => {
    const vars = skyVars('clear-day', { left: 40, top: 20 })
    expect(vars['--sky-top']).toBe(SKIES['clear-day'].top)
    expect(vars['--glow-x']).toBe('40%')
    expect(vars['--glow-y']).toBe('20%')
    expect(vars['--glass-alpha']).toBe(String(SKIES['clear-day'].alpha))
  })
})
