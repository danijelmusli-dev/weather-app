import type { WeatherCase } from '../weatherCase'
import type { ParticleSpec, Wind } from './types'

export interface ParticlePlan {
  specs: ParticleSpec[]
  wind: Wind
}

/** Wind speed and direction as a drift the particles can use. */
export function windFor(c: Pick<WeatherCase, 'windSpeed' | 'windDirection'>): Wind {
  const strength = Math.min(1, Math.max(0, c.windSpeed / 60))
  // windDirection is where the wind blows FROM, so wind from the west (270) blows right.
  const dir = -Math.sin((c.windDirection * Math.PI) / 180)
  return { dir, strength }
}

const spec = (kind: ParticleSpec['kind'], count: number, scale?: number): ParticleSpec => ({
  kind,
  count,
  scale,
})

/**
 * Weather logic, step three: every weather type and situation gets its own particles,
 * and wind adds gust lines and tumbling leaves on top of whatever else is happening.
 */
export function particlesFor(c: WeatherCase): ParticlePlan {
  const night = c.daylight === 'night'
  const specs: ParticleSpec[] = []
  const key = `${c.type}.${c.situation}`

  switch (key) {
    case 'clear.pleasant':
      if (night) specs.push(spec('stars', 110))
      break
    case 'clear.dry':
      if (night) specs.push(spec('stars', 90), spec('fireflies', 22))
      break
    case 'clear.hot':
      specs.push(night ? spec('stars', 100) : spec('heat', 34))
      break
    case 'clear.frosty':
      specs.push(spec('frost', 38))
      if (night) specs.push(spec('stars', 80))
      break

    case 'partly-cloudy.fair':
    case 'partly-cloudy.chilly':
    case 'partly-cloudy.muggy':
      specs.push(spec('clouds', Math.max(3, Math.round(c.cloudCover / 10))))
      if (night) specs.push(spec('stars', 60))
      break

    case 'overcast.gray':
    case 'overcast.cold':
    case 'overcast.humid':
      specs.push(spec('clouds', 9))
      break

    case 'fog.fog':
      specs.push(spec('fog', 5))
      break
    case 'fog.freezing':
      specs.push(spec('fog', 5), spec('frost', 18))
      break

    case 'drizzle.light':
      specs.push(spec('clouds', 3), spec('drizzle', 70))
      break
    case 'drizzle.steady':
      specs.push(spec('clouds', 4), spec('drizzle', 110))
      break
    case 'drizzle.freezing':
      specs.push(spec('clouds', 3), spec('drizzle', 80), spec('frost', 20))
      break

    case 'rain.light':
      specs.push(spec('clouds', 3), spec('rain', 70))
      break
    case 'rain.steady':
      specs.push(spec('clouds', 4), spec('rain', 115))
      break
    case 'rain.heavy':
      specs.push(spec('clouds', 5), spec('downpour', 210))
      break
    case 'rain.freezing':
      specs.push(spec('clouds', 3), spec('sleet', 100))
      break

    case 'snow.light':
      specs.push(spec('snow', 60))
      break
    case 'snow.steady':
      specs.push(spec('snow', 105))
      break
    case 'snow.heavy':
      specs.push(spec('blizzard', 230))
      break
    case 'snow.grains':
      specs.push(spec('snow', 150, 0.55))
      break

    case 'storm.thunder':
      specs.push(spec('clouds', 5), spec('downpour', 180), spec('lightning', 1))
      break
    case 'storm.hail':
      specs.push(spec('clouds', 5), spec('hail', 70), spec('lightning', 1))
      break
  }

  // A clear sky only shows the clouds the forecast really has: none under 10% cover.
  if (c.type === 'clear' && c.cloudCover >= 10) {
    specs.push(spec('clouds', Math.max(1, Math.round(c.cloudCover / 12))))
  }

  // Wind: gust lines from "windy" up, plus leaves where there is nothing falling from the sky.
  const falling = ['drizzle', 'rain', 'snow', 'storm'].includes(c.type)
  if (c.wind === 'windy') {
    specs.push(spec('gusts', 16))
    if (!falling) specs.push(spec('leaves', 9))
  } else if (c.wind === 'gale') {
    specs.push(spec('gusts', 30))
    if (!falling) specs.push(spec('leaves', 18))
  } else if (c.wind === 'breezy' && !falling && c.type !== 'fog') {
    specs.push(spec('gusts', 6))
  }

  return { specs, wind: windFor(c) }
}

/** Identifies a plan, so a particle system is rebuilt only when the weather's particles really change. */
export function planKey(plan: ParticlePlan): string {
  const specs = plan.specs.map((s) => `${s.kind}:${s.count}:${s.scale ?? 1}`).join(',')
  return `${specs}|${plan.wind.dir.toFixed(1)}:${plan.wind.strength.toFixed(1)}`
}
