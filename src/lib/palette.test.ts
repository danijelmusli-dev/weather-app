import { describe, expect, it } from 'vitest'
import { contrast, hexToHsl, hexToRgb, luminance } from './color'
import {
  backdropSamples,
  BASE,
  buildPalette,
  dim,
  glassContrast,
  MIN_CONTRAST,
  nightify,
  paletteVars,
  type Palette,
} from './palette'
import { classifyWeather, SITUATIONS, type WeatherConditions } from './weatherCase'

const calm: WeatherConditions = {
  code: 0,
  isDay: true,
  temperature: 20,
  windSpeed: 5,
  windDirection: 270,
  humidity: 60,
}
const palette = (over: Partial<WeatherConditions>): Palette =>
  buildPalette(classifyWeather({ ...calm, ...over }))
const hue = (hex: string) => hexToHsl(hex)[0]
const sat = (hex: string) => hexToHsl(hex)[1]
const light = (hex: string) => hexToHsl(hex)[2]

describe('the weather-to-colour logic', () => {
  it('snowy places get the whitest sky of all, with white ink on smoked glass', () => {
    for (const code of [71, 73, 75, 77]) {
      const p = palette({ code, temperature: -2, humidity: 85 })
      expect(light(p.bottom), `code ${code}`).toBeGreaterThan(0.8)
      expect(light(p.top), `code ${code}`).toBeGreaterThan(0.55)
      expect(p.ink).toBe('#ffffff')
    }
    const rain = palette({ code: 63, temperature: 6, humidity: 85 })
    expect(light(palette({ code: 73, temperature: -2 }).bottom)).toBeGreaterThan(light(rain.bottom))
  })
  it('nice weather is a blue sky', () => {
    const p = palette({ code: 0, temperature: 22, humidity: 55 })
    expect(hue(p.top)).toBeGreaterThan(205)
    expect(hue(p.top)).toBeLessThan(225)
  })
  it('sunny and dry is vibrant green', () => {
    const p = palette({ code: 0, temperature: 24, humidity: 28 })
    expect(hue(p.top)).toBeGreaterThan(140)
    expect(hue(p.top)).toBeLessThan(165)
    expect(sat(p.top)).toBeGreaterThan(0.7)
  })
  it('heat is amber, frost is ice, thunder is violet', () => {
    expect(hue(palette({ code: 0, temperature: 35 }).top)).toBeLessThan(30)
    const frost = palette({ code: 0, temperature: -4 })
    expect(hue(frost.top)).toBeGreaterThan(190)
    expect(hue(frost.top)).toBeLessThan(215)
    const storm = palette({ code: 95 })
    expect(hue(storm.top)).toBeGreaterThan(250)
    expect(hue(storm.top)).toBeLessThan(280)
  })
  it('every type has its own colour family', () => {
    const tops = [0, 3, 45, 63, 73, 95].map((code) => palette({ code }).top)
    expect(new Set(tops).size).toBe(tops.length)
  })

  it('wind greys and dims every palette, and a gale more than a windy day', () => {
    for (const code of [0, 2, 3, 45, 53, 63, 73, 95]) {
      const calmP = palette({ code, windSpeed: 5 })
      const windy = palette({ code, windSpeed: 45 })
      const gale = palette({ code, windSpeed: 70 })
      for (const side of ['top', 'bottom'] as const) {
        expect(sat(windy[side]), `${code} ${side} windy`).toBeLessThanOrEqual(sat(calmP[side]))
        expect(sat(gale[side]), `${code} ${side} gale`).toBeLessThanOrEqual(sat(windy[side]))
        expect(light(gale[side]), `${code} ${side} gale`).toBeLessThanOrEqual(light(calmP[side]))
      }
      expect(sat(gale.top)).toBeLessThan(sat(calmP.top))
    }
  })
  it('wind turns vibrant green into a dusty one', () => {
    const calmGreen = palette({ code: 0, humidity: 25, windSpeed: 5 })
    const windyGreen = palette({ code: 0, humidity: 25, windSpeed: 50 })
    expect(sat(windyGreen.top)).toBeLessThan(sat(calmGreen.top) * 0.7)
    expect(hue(windyGreen.top)).toBeCloseTo(hue(calmGreen.top), -1) // still green, just muted
  })

  it('night is darker than day for every base palette', () => {
    for (const [key, base] of Object.entries(BASE)) {
      for (const side of ['top', 'bottom'] as const) {
        expect(luminance(hexToRgb(nightify(base[side]))), `${key} ${side}`).toBeLessThan(
          luminance(hexToRgb(base[side])),
        )
      }
    }
  })
  it('night skies lean indigo', () => {
    const night = palette({ code: 0, isDay: false })
    expect(hue(night.top)).toBeGreaterThan(215)
    expect(hue(night.top)).toBeLessThan(245)
  })

  it('dim() leaves a colour alone at zero and never brightens', () => {
    expect(dim('#1c6fe0', 0)).toBe('#1c6fe0')
    expect(light(dim('#1c6fe0', 1))).toBeLessThan(light('#1c6fe0'))
  })

  it('has a palette for every situation of every type', () => {
    for (const [type, situations] of Object.entries(SITUATIONS)) {
      for (const situation of situations) expect(BASE[`${type}.${situation}`]).toBeDefined()
    }
  })

  it('only clear and partly cloudy skies get a sun or moon', () => {
    expect(palette({ code: 0 }).glow).not.toBeNull()
    expect(palette({ code: 2, isDay: false }).glow).not.toBeNull()
    for (const code of [3, 45, 63, 73, 95]) expect(palette({ code }).glow).toBeNull()
  })
})

describe('the glass is solved so text always passes WCAG AA', () => {
  const codes = [
    0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86,
    95, 96, 99,
  ]
  let count = 0
  let maxAlpha = 0

  const verify = (p: Palette) => {
    const samples = backdropSamples(p.top, p.bottom, p.glow)
    const ink = hexToRgb(p.ink)
    const tint = hexToRgb(p.tint)
    return {
      normal: glassContrast(samples, ink, tint, p.alpha, true),
      dense: glassContrast(samples, ink, tint, p.alphaDense, true),
    }
  }

  it('holds for every combination of code, daylight, wind, temperature and humidity', () => {
    for (const code of codes) {
      for (const isDay of [true, false]) {
        for (const windSpeed of [0, 25, 45, 70]) {
          for (const temperature of [-8, 4, 15, 25, 35]) {
            for (const humidity of [20, 60, 90]) {
              const p = palette({ code, isDay, windSpeed, temperature, humidity })
              const { normal, dense } = verify(p)
              count++
              maxAlpha = Math.max(maxAlpha, p.alpha)
              expect(normal, p.key).toBeGreaterThanOrEqual(MIN_CONTRAST)
              expect(dense, `${p.key} dense`).toBeGreaterThanOrEqual(MIN_CONTRAST)
            }
          }
        }
      }
    }
    expect(count).toBeGreaterThan(3000)
  }, 30_000) // thousands of palettes: slower than the 5 s default on CI

  it('keeps the glass genuinely transparent', () => {
    // Computed in the test above; re-derived here so a failure names the palette.
    const worst = codes.flatMap((code) =>
      [true, false].flatMap((isDay) =>
        [0, 45, 70].map((windSpeed) => ({ p: palette({ code, isDay, windSpeed }) })),
      ),
    )
    // Snow is the one type allowed denser glass, because its sky is nearly white.
    for (const { p } of worst) {
      expect(p.alpha, p.key).toBeLessThanOrEqual(p.key.startsWith('snow.') ? 0.72 : 0.45)
    }
    expect(maxAlpha).toBeLessThanOrEqual(0.72)
  })

  it('uses white ink on every sky, deepening bright skies instead of frosting the glass', () => {
    for (const code of codes) {
      for (const isDay of [true, false]) expect(palette({ code, isDay }).ink).toBe('#ffffff')
    }
    const nice = palette({ code: 0, temperature: 22, humidity: 55 })
    expect(nice.alpha).toBeLessThanOrEqual(0.45)
    expect(contrast(hexToRgb(nice.top), hexToRgb('#ffffff'))).toBeGreaterThan(3)
    // Still a recognisably blue sky, just deeper.
    const [hue] = hexToHsl(nice.bottom)
    expect(hue).toBeGreaterThan(190)
    expect(hue).toBeLessThan(230)
  })
})

describe('paletteVars', () => {
  it('exposes the palette as CSS custom properties', () => {
    const p = palette({ code: 0 })
    const vars = paletteVars(p, { left: 40, top: 20 })
    expect(vars['--sky-top']).toBe(p.top)
    expect(vars['--ink']).toBe(p.ink)
    expect(vars['--glass-alpha']).toBe(String(p.alpha))
    expect(vars['--glow-x']).toBe('40%')
    expect(vars['--glow-opacity']).toBe('1')
  })
  it('hides the glow when the sky has none', () => {
    expect(paletteVars(palette({ code: 63 }))['--glow-opacity']).toBe('0')
  })
})

describe('palette keys', () => {
  it('encode type, situation, daylight and wind', () => {
    expect(palette({ code: 0, humidity: 25, isDay: false, windSpeed: 40 }).key).toBe(
      'clear.dry.night.windy',
    )
  })
})
