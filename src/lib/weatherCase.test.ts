import { describe, expect, it } from 'vitest'
import {
  classifyWeather,
  SITUATIONS,
  tempBand,
  windLevel,
  type WeatherConditions,
} from './weatherCase'

const base: WeatherConditions = {
  code: 0,
  isDay: true,
  temperature: 20,
  windSpeed: 5,
  windDirection: 270,
  humidity: 60,
}
const classify = (over: Partial<WeatherConditions>) => classifyWeather({ ...base, ...over })

describe('wind and temperature bands', () => {
  it.each([
    [0, 'calm'],
    [19.9, 'calm'],
    [20, 'breezy'],
    [34, 'breezy'],
    [35, 'windy'],
    [54, 'windy'],
    [55, 'gale'],
    [120, 'gale'],
  ])('%s km/h is %s', (kmh, level) => expect(windLevel(kmh)).toBe(level))

  it.each([
    [-5, 'freezing'],
    [0, 'freezing'],
    [5, 'cold'],
    [15, 'mild'],
    [25, 'warm'],
    [31, 'hot'],
  ])('%s°C is %s', (c, band) => expect(tempBand(c)).toBe(band))
})

describe('clear skies', () => {
  it('nice weather is the pleasant (blue sky) case', () => {
    expect(classify({ code: 0, temperature: 22, humidity: 55 })).toMatchObject({
      type: 'clear',
      situation: 'pleasant',
    })
    expect(classify({ code: 1, temperature: 18, humidity: 70 }).situation).toBe('pleasant')
  })
  it('sunny and dry is its own case', () => {
    expect(classify({ code: 0, temperature: 24, humidity: 30 }).situation).toBe('dry')
  })
  it('dry only counts when it is not freezing', () => {
    expect(classify({ code: 0, temperature: 4, humidity: 25 }).situation).toBe('pleasant')
  })
  it('heat and frost override humidity', () => {
    expect(classify({ code: 0, temperature: 34, humidity: 20 }).situation).toBe('hot')
    expect(classify({ code: 0, temperature: -3, humidity: 20 }).situation).toBe('frosty')
  })
})

describe('other types and their situations', () => {
  it.each([
    [2, { temperature: 18 }, 'partly-cloudy', 'fair'],
    [2, { temperature: 3 }, 'partly-cloudy', 'chilly'],
    [2, { temperature: 28, humidity: 85 }, 'partly-cloudy', 'muggy'],
    [3, { temperature: 15, humidity: 50 }, 'overcast', 'gray'],
    [3, { temperature: 2 }, 'overcast', 'cold'],
    [3, { temperature: 24, humidity: 90 }, 'overcast', 'humid'],
    [45, { temperature: 8 }, 'fog', 'fog'],
    [48, { temperature: -2 }, 'fog', 'freezing'],
    [51, {}, 'drizzle', 'light'],
    [55, {}, 'drizzle', 'steady'],
    [57, {}, 'drizzle', 'freezing'],
    [61, {}, 'rain', 'light'],
    [63, {}, 'rain', 'steady'],
    [65, {}, 'rain', 'heavy'],
    [82, {}, 'rain', 'heavy'],
    [67, {}, 'rain', 'freezing'],
    [71, {}, 'snow', 'light'],
    [73, {}, 'snow', 'steady'],
    [75, {}, 'snow', 'heavy'],
    [77, {}, 'snow', 'grains'],
    [95, {}, 'storm', 'thunder'],
    [99, {}, 'storm', 'hail'],
  ] as const)('code %i %j is %s / %s', (code, over, type, situation) => {
    expect(classify({ code, ...over })).toMatchObject({ type, situation })
  })

  it('treats an unknown code as a plain overcast day instead of failing', () => {
    expect(classify({ code: 42 })).toMatchObject({ type: 'overcast' })
  })

  it('carries daylight and wind through', () => {
    const c = classify({ code: 63, isDay: false, windSpeed: 60, windDirection: 90 })
    expect(c).toMatchObject({ daylight: 'night', wind: 'gale', windSpeed: 60, windDirection: 90 })
  })

  it('every situation it can produce is declared in SITUATIONS', () => {
    for (let code = 0; code <= 99; code++) {
      for (const temperature of [-10, 5, 15, 25, 35]) {
        for (const humidity of [20, 60, 90]) {
          const c = classify({ code, temperature, humidity })
          expect((SITUATIONS[c.type] as readonly string[]).includes(c.situation)).toBe(true)
        }
      }
    }
  })
})
