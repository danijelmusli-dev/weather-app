/** One distinct effect per kind of weather (see specs.ts for which weather uses which). */
export type ParticleKind =
  | 'motes' // sunny: soft light motes drifting up
  | 'pollen' // sunny and dry: tiny seeds wandering sideways
  | 'fireflies' // dry nights: blinking warm dots
  | 'heat' // hot: warm orbs rising and fading
  | 'frost' // frosty: glinting four-point sparkles
  | 'stars' // clear nights: twinkling stars and the odd shooting star
  | 'clouds' // soft clouds drifting with the wind
  | 'fog' // large slow veils
  | 'drizzle' // fine, short streaks
  | 'rain' // streaks that land with splashes
  | 'downpour' // heavy, fast, long streaks
  | 'sleet' // streaks mixed with ice pellets
  | 'snow' // swaying flakes
  | 'blizzard' // wind-driven streaky snow
  | 'hail' // bouncing pellets
  | 'lightning' // slow, dim flashes and a jagged bolt
  | 'gusts' // long wind lines
  | 'leaves' // tumbling leaves

export interface ParticleSpec {
  kind: ParticleKind
  /** Particles for a 1280 x 800 screen; scaled by the real screen area. */
  count: number
  /** Optional size multiplier (grains of snow are smaller flakes). */
  scale?: number
}

export interface Wind {
  /** -1 blows left, 1 blows right. */
  dir: number
  /** 0 (still) to 1 (gale). */
  strength: number
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  alpha: number
  phase: number
  life: number
  maxLife: number
  /** Where a falling particle lands (rain splashes, hail bounces). */
  land: number
  /** Streak length, or cloud width. */
  len: number
  aux: number
  /** Cloud puffs as [dx, dy, radius, ...]. */
  puffs?: number[]
}

export interface Bolt {
  points: [number, number][]
  /** Seconds left. */
  ttl: number
}

export interface Splash {
  x: number
  y: number
  age: number
}

export interface LayerState {
  /** Lightning and shooting stars: when the next one is due (seconds). */
  nextAt: number
  bolt: Bolt | null
  flash: number
  lastFlashAt: number
  splashes: Splash[]
  shooting: { x: number; y: number; vx: number; vy: number; ttl: number } | null
}

export interface Layer {
  spec: ParticleSpec
  particles: Particle[]
  state: LayerState
}

export interface System {
  width: number
  height: number
  time: number
  wind: Wind
  layers: Layer[]
}

/** What the renderer needs to know about the sky. */
export interface ParticleStyle {
  night: boolean
  accent: string
  /** Colour of clouds and fog, as r, g, b. */
  cloud: [number, number, number]
}

export type Rng = () => number
