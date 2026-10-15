/**
 * Weather logic, step one: turn raw conditions into a WeatherCase.
 *
 *   type        what is happening        clear, partly-cloudy, overcast, fog, drizzle, rain, snow, storm
 *   situation   which case of that type  e.g. clear -> pleasant | dry | hot | frosty
 *   daylight    day or night
 *   wind        calm | breezy | windy | gale (a modifier that greys and dims any palette)
 *
 * The palette (lib/palette.ts) and the particle effects (lib/particles/specs.ts) are both
 * derived from this one object, so the colours and the weather on screen always agree.
 */

export type WeatherType =
  'clear' | 'partly-cloudy' | 'overcast' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm'

export type Daylight = 'day' | 'night'
export type WindLevel = 'calm' | 'breezy' | 'windy' | 'gale'
export type TempBand = 'freezing' | 'cold' | 'mild' | 'warm' | 'hot'

/** Every situation each type can be in. The palette table must cover all of them. */
export const SITUATIONS = {
  clear: ['pleasant', 'dry', 'hot', 'frosty'],
  'partly-cloudy': ['fair', 'chilly', 'muggy'],
  overcast: ['gray', 'cold', 'humid'],
  fog: ['fog', 'freezing'],
  drizzle: ['light', 'steady', 'freezing'],
  rain: ['light', 'steady', 'heavy', 'freezing'],
  snow: ['light', 'steady', 'heavy', 'grains'],
  storm: ['thunder', 'hail'],
} as const satisfies Record<WeatherType, readonly string[]>

export interface WeatherConditions {
  /** WMO weather code. */
  code: number
  isDay: boolean
  /** °C */
  temperature: number
  /** km/h */
  windSpeed: number
  /** Degrees the wind blows FROM. */
  windDirection: number
  /** % */
  humidity: number
  /** % of the sky covered by cloud. Worked out from the code when the API gave none. */
  cloudCover?: number
}

export interface WeatherCase {
  type: WeatherType
  situation: string
  daylight: Daylight
  wind: WindLevel
  tempBand: TempBand
  windSpeed: number
  windDirection: number
  /** % of the sky covered by cloud. */
  cloudCover: number
}

/** Rough cover for a WMO code, for when the real figure is missing. */
const COVER_BY_CODE: Record<number, number> = { 0: 0, 1: 15, 2: 50, 3: 100 }

export function windLevel(kmh: number): WindLevel {
  if (kmh < 20) return 'calm'
  if (kmh < 35) return 'breezy'
  if (kmh < 55) return 'windy'
  return 'gale'
}

export function tempBand(celsius: number): TempBand {
  if (celsius <= 0) return 'freezing'
  if (celsius <= 10) return 'cold'
  if (celsius <= 20) return 'mild'
  if (celsius <= 30) return 'warm'
  return 'hot'
}

/** Clear skies: nice weather is blue; sunny and dry turns vibrant green; heat and frost have their own. */
function clearSituation(c: WeatherConditions): string {
  if (c.temperature >= 31) return 'hot'
  if (c.temperature <= 2) return 'frosty'
  if (c.humidity < 40 && c.temperature >= 8) return 'dry'
  return 'pleasant'
}

export function classifyWeather(c: WeatherConditions): WeatherCase {
  const band = tempBand(c.temperature)
  const cold = band === 'freezing' || band === 'cold'
  let type: WeatherType
  let situation: string

  switch (c.code) {
    case 0:
    case 1:
      type = 'clear'
      situation = clearSituation(c)
      break
    case 2:
      type = 'partly-cloudy'
      situation = cold ? 'chilly' : c.humidity >= 75 && c.temperature >= 22 ? 'muggy' : 'fair'
      break
    case 45:
    case 48:
      type = 'fog'
      situation = c.temperature <= 0 ? 'freezing' : 'fog'
      break
    case 51:
      type = 'drizzle'
      situation = 'light'
      break
    case 53:
    case 55:
      type = 'drizzle'
      situation = 'steady'
      break
    case 56:
    case 57:
      type = 'drizzle'
      situation = 'freezing'
      break
    case 61:
    case 80:
      type = 'rain'
      situation = 'light'
      break
    case 63:
    case 81:
      type = 'rain'
      situation = 'steady'
      break
    case 65:
    case 82:
      type = 'rain'
      situation = 'heavy'
      break
    case 66:
    case 67:
      type = 'rain'
      situation = 'freezing'
      break
    case 71:
    case 85:
      type = 'snow'
      situation = 'light'
      break
    case 73:
    case 86:
      type = 'snow'
      situation = 'steady'
      break
    case 75:
      type = 'snow'
      situation = 'heavy'
      break
    case 77:
      type = 'snow'
      situation = 'grains'
      break
    case 95:
      type = 'storm'
      situation = 'thunder'
      break
    case 96:
    case 99:
      type = 'storm'
      situation = 'hail'
      break
    case 3:
    default:
      // Overcast, and any code we do not know, reads as a plain grey day.
      type = 'overcast'
      situation = cold ? 'cold' : c.humidity >= 80 && c.temperature >= 18 ? 'humid' : 'gray'
  }

  return {
    type,
    situation,
    daylight: c.isDay ? 'day' : 'night',
    wind: windLevel(c.windSpeed),
    tempBand: band,
    windSpeed: c.windSpeed,
    windDirection: c.windDirection,
    cloudCover: c.cloudCover ?? COVER_BY_CODE[c.code] ?? 100,
  }
}
