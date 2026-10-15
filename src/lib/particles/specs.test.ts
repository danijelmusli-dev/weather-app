import { describe, expect, it } from 'vitest'
import { classifyWeather, SITUATIONS, type WeatherConditions } from '../weatherCase'
import { particlesFor, windFor } from './specs'
import type { ParticleKind } from './types'

const calm: WeatherConditions = {
  code: 0,
  isDay: true,
  temperature: 20,
  windSpeed: 5,
  windDirection: 270,
  humidity: 60,
}
const plan = (over: Partial<WeatherConditions>) =>
  particlesFor(classifyWeather({ ...calm, ...over }))
const kinds = (over: Partial<WeatherConditions>): ParticleKind[] =>
  plan(over).specs.map((s) => s.kind)

describe('every weather has its own particles', () => {
  it('gives each situation of each type at least one effect', () => {
    for (const code of [0, 2, 3, 45, 51, 53, 56, 61, 63, 65, 66, 71, 73, 75, 77, 95, 96]) {
      for (const isDay of [true, false]) {
        for (const temperature of [-6, 15, 35]) {
          for (const humidity of [20, 90]) {
            const c = classifyWeather({ ...calm, code, isDay, temperature, humidity })
            expect((SITUATIONS[c.type] as readonly string[]).includes(c.situation)).toBe(true)

            if (c.type !== 'clear' || !isDay) {
              expect(particlesFor(c).specs.length, `${c.type}.${c.situation}`).toBeGreaterThan(0)
            }
          }
        }
      }
    }
  })

  it('uses a distinct signature effect per weather type', () => {
    expect(kinds({ code: 0, temperature: 22, humidity: 55, cloudCover: 40 })).toContain('clouds')
    expect(kinds({ code: 0, temperature: 35 })).toContain('heat')
    expect(kinds({ code: 0, temperature: -5 })).toContain('frost')
    expect(kinds({ code: 0, isDay: false })).toContain('stars')
    expect(kinds({ code: 0, isDay: false, humidity: 20 })).toContain('fireflies')
    expect(kinds({ code: 2 })).toContain('clouds')
    expect(kinds({ code: 3 })).toContain('clouds')
    expect(kinds({ code: 45 })).toContain('fog')
    expect(kinds({ code: 53 })).toContain('drizzle')
    expect(kinds({ code: 63 })).toContain('rain')
    expect(kinds({ code: 65 })).toContain('downpour')
    expect(kinds({ code: 67 })).toContain('sleet')
    expect(kinds({ code: 73, temperature: -3 })).toContain('snow')
    expect(kinds({ code: 75, temperature: -3 })).toContain('blizzard')
    expect(kinds({ code: 96 })).toContain('hail')
  })

  it('heavier weather means more particles', () => {
    const count = (code: number, kind: ParticleKind) =>
      plan({ code }).specs.find((s) => s.kind === kind)?.count ?? 0
    expect(count(65, 'downpour')).toBeGreaterThan(count(61, 'rain'))
    expect(count(63, 'rain')).toBeGreaterThan(count(61, 'rain'))
  })

  it('only thunderstorms have lightning', () => {
    expect(kinds({ code: 95 })).toContain('lightning')
    expect(kinds({ code: 96 })).toContain('lightning')
    for (const code of [0, 2, 3, 45, 53, 63, 65, 73])
      expect(kinds({ code })).not.toContain('lightning')
  })

  it('snow grains are small flakes', () => {
    expect(plan({ code: 77 }).specs.find((s) => s.kind === 'snow')?.scale).toBeLessThan(1)
  })
})

describe('wind', () => {
  it('adds gust lines from windy up, and leaves where nothing falls', () => {
    expect(kinds({ code: 0, windSpeed: 5 })).not.toContain('gusts')
    expect(kinds({ code: 0, windSpeed: 45 })).toEqual(expect.arrayContaining(['gusts', 'leaves']))
    expect(kinds({ code: 0, windSpeed: 70 })).toEqual(expect.arrayContaining(['gusts', 'leaves']))
  })
  it('a gale is wilder than a windy day', () => {
    const count = (speed: number, kind: ParticleKind) =>
      plan({ code: 0, windSpeed: speed }).specs.find((s) => s.kind === kind)?.count ?? 0
    expect(count(70, 'gusts')).toBeGreaterThan(count(45, 'gusts'))
    expect(count(70, 'leaves')).toBeGreaterThan(count(45, 'leaves'))
  })
  it('keeps leaves out of rain and snow, but still blows the gusts', () => {
    expect(kinds({ code: 63, windSpeed: 60 })).not.toContain('leaves')
    expect(kinds({ code: 63, windSpeed: 60 })).toContain('gusts')
  })
  it('turns direction and speed into a drift', () => {
    expect(windFor({ windSpeed: 30, windDirection: 270 })).toMatchObject({ dir: 1, strength: 0.5 })
    expect(windFor({ windSpeed: 30, windDirection: 90 }).dir).toBeCloseTo(-1)
    expect(windFor({ windSpeed: 200, windDirection: 0 }).strength).toBe(1)
    expect(windFor({ windSpeed: 0, windDirection: 0 }).strength).toBe(0)
  })
})

describe('sunny skies carry only the clouds the forecast has', () => {
  it('keeps a sky with under 10% cover completely clear by day', () => {
    for (const humidity of [20, 60]) {
      for (const temperature of [5, 20]) {
        expect(kinds({ code: 0, isDay: true, cloudCover: 3, temperature, humidity })).toEqual([])
      }
    }
  })
  it('draws more clouds as the cover grows, and never circles of light', () => {
    const count = (cloudCover: number) =>
      plan({ code: 0, cloudCover }).specs.find((s) => s.kind === 'clouds')?.count ?? 0
    expect(count(10)).toBeGreaterThan(0)
    expect(count(60)).toBeGreaterThan(count(10))
    expect(kinds({ code: 0, cloudCover: 40 })).not.toContain('motes' as ParticleKind)
  })
  it('falls back to the weather code when the cover is missing', () => {
    expect(kinds({ code: 0 })).toEqual([])
    expect(kinds({ code: 1 })).toContain('clouds')
  })
})
