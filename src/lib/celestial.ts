import { sunTimes, toMinutes } from './time'

export interface Position {
  /** Percent from the left / top of the viewport. */
  left: number
  top: number
}

export const DEFAULT_GLOW: Position = { left: 78, top: 34 }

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
