import { sunTimes, toMinutes } from './time'
import { weatherInfo, type WeatherTheme } from './weatherCodes'

export type SkyKey = 'idle' | `${WeatherTheme}-${'day' | 'night'}`
export type SkyLayer = 'stars' | 'clouds' | 'rain' | 'snow' | 'fog' | 'storm'

export interface Sky {
  /** Gradient stops, top to bottom. */
  top: string
  bottom: string
  /** Base colour of the glass sitting on this sky, and how opaque it is. */
  tint: string
  alpha: number
  /** Colour of the sun / moon glow, if the sky has one. */
  glow: string | null
  layers: SkyLayer[]
}

/**
 * The single source of truth for every sky: the CSS variables, the browser
 * theme colour and the contrast tests are all derived from this table.
 * Glass is tinted dark on purpose so white text stays readable on any sky.
 */
export const SKIES: Record<SkyKey, Sky> = {
  idle: {
    top: '#232a68',
    bottom: '#9c4466',
    tint: '#120f2e',
    alpha: 0.54,
    glow: '#ffb48a',
    layers: ['clouds'],
  },
  'clear-day': {
    top: '#1a56b0',
    bottom: '#4590dc',
    tint: '#06214a',
    alpha: 0.52,
    glow: '#fff1b8',
    layers: [],
  },
  'clear-night': {
    top: '#060b22',
    bottom: '#1d2f66',
    tint: '#040818',
    alpha: 0.46,
    glow: '#dfe8ff',
    layers: ['stars'],
  },
  'cloudy-day': {
    top: '#37557f',
    bottom: '#5f7a98',
    tint: '#0d1d36',
    alpha: 0.52,
    glow: null,
    layers: ['clouds'],
  },
  'cloudy-night': {
    top: '#0d172b',
    bottom: '#2a3b58',
    tint: '#060c18',
    alpha: 0.5,
    glow: null,
    layers: ['stars', 'clouds'],
  },
  'fog-day': {
    top: '#566a7f',
    bottom: '#6c8196',
    tint: '#14212e',
    alpha: 0.56,
    glow: null,
    layers: ['fog'],
  },
  'fog-night': {
    top: '#222c38',
    bottom: '#47535f',
    tint: '#0a1017',
    alpha: 0.5,
    glow: null,
    layers: ['fog'],
  },
  'rain-day': {
    top: '#2f4a68',
    bottom: '#567590',
    tint: '#0a1829',
    alpha: 0.56,
    glow: null,
    layers: ['clouds', 'rain'],
  },
  'rain-night': {
    top: '#080f1e',
    bottom: '#22324a',
    tint: '#050a14',
    alpha: 0.5,
    glow: null,
    layers: ['clouds', 'rain'],
  },
  'snow-day': {
    top: '#4c6788',
    bottom: '#6a83a2',
    tint: '#0f2038',
    alpha: 0.56,
    glow: null,
    layers: ['clouds', 'snow'],
  },
  'snow-night': {
    top: '#16213b',
    bottom: '#455a7e',
    tint: '#080e1e',
    alpha: 0.5,
    glow: null,
    layers: ['stars', 'snow'],
  },
  'storm-day': {
    top: '#262e41',
    bottom: '#586277',
    tint: '#080c18',
    alpha: 0.52,
    glow: null,
    layers: ['clouds', 'rain', 'storm'],
  },
  'storm-night': {
    top: '#080a15',
    bottom: '#242940',
    tint: '#04060d',
    alpha: 0.5,
    glow: null,
    layers: ['clouds', 'rain', 'storm'],
  },
}

export function skyFor(weatherCode: number, isDay: boolean): SkyKey {
  const { theme } = weatherInfo(weatherCode, isDay)
  return `${theme}-${isDay ? 'day' : 'night'}`
}

function rgbTriple(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}

export interface Position {
  /** Percent from the left / top of the viewport. */
  left: number
  top: number
}

const DEFAULT_GLOW: Position = { left: 78, top: 34 }

/**
 * Where the sun (by day) or moon (by night) glows: it travels an arc between the
 * place's real sunrise and sunset. Falls back to a fixed spot near the poles,
 * where the API has no usable sun times.
 */
export function celestialPosition(
  now: string,
  sunrise: string | null,
  sunset: string | null,
  isDay: boolean,
): Position {
  const sun = sunTimes(sunrise, sunset)
  if (!sun) return DEFAULT_GLOW

  const t = toMinutes(now)
  const rise = toMinutes(sun.sunrise)
  const set = toMinutes(sun.sunset)

  let progress: number
  if (isDay) {
    progress = (t - rise) / (set - rise)
  } else {
    const night = 1440 - (set - rise)
    progress = ((((t - set) % 1440) + 1440) % 1440) / night
  }
  progress = Math.min(1, Math.max(0, progress))

  return {
    left: Math.round(12 + progress * 76),
    top: Math.round(62 - Math.sin(Math.PI * progress) * 32),
  }
}

/** CSS custom properties for a sky. Applied through the CSSOM, so no inline-style CSP issue. */
export function skyVars(key: SkyKey, glow: Position = DEFAULT_GLOW): Record<string, string> {
  const sky = SKIES[key]
  return {
    '--sky-top': sky.top,
    '--sky-bottom': sky.bottom,
    '--glass-tint': sky.tint,
    '--glass-alpha': String(sky.alpha),
    '--glow-opacity': sky.glow ? '1' : '0',
    '--glow-rgb': rgbTriple(sky.glow ?? '#000000'),
    '--glow-x': `${glow.left}%`,
    '--glow-y': `${glow.top}%`,
  }
}
