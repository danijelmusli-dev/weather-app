import {
  clamp,
  contrast,
  hexToHsl,
  hexToRgb,
  hslToHex,
  hslToRgb,
  mix,
  pullHue,
  rgbToHex,
  type RGB,
} from './color'
import { DEFAULT_GLOW, type Position } from './celestial'
import type { Daylight, WeatherCase, WindLevel } from './weatherCase'

/**
 * Weather logic, step two: a WeatherCase becomes a palette by rule.
 *
 *   1. BASE gives the daytime colours for each weather type and situation:
 *        nice clear weather  -> blue sky
 *        sunny and dry       -> vibrant green
 *        heat -> amber, frost -> ice, fog -> milky grey, rain -> slate, snow -> pale blue,
 *        thunder -> violet ...
 *   2. nightify() turns any daytime palette into its night version.
 *   3. dim() greys and darkens it for wind (calm < breezy < windy < gale).
 *   4. The glass is solved last: ink colour, glass tint and the lowest opacity that still
 *      gives every piece of text AA contrast over the sky.
 */

interface Base {
  top: string
  bottom: string
  /** Colour of highlights: the sun, range bars, particles. */
  accent: string
}

export const BASE: Record<string, Base> = {
  'clear.pleasant': { top: '#1c6fe0', bottom: '#7ec6f6', accent: '#ffd54a' },
  'clear.dry': { top: '#0c9a5f', bottom: '#a6e86f', accent: '#fff6a8' },
  'clear.hot': { top: '#e0561f', bottom: '#ffc15a', accent: '#fff0b3' },
  'clear.frosty': { top: '#2f8fc9', bottom: '#d3f1fc', accent: '#ffffff' },

  'partly-cloudy.fair': { top: '#3f7fc6', bottom: '#b8d4ea', accent: '#ffe08a' },
  'partly-cloudy.chilly': { top: '#587ba0', bottom: '#b6c7d8', accent: '#e8f1fa' },
  'partly-cloudy.muggy': { top: '#7790a6', bottom: '#e2cba8', accent: '#ffe3b0' },

  'overcast.gray': { top: '#667384', bottom: '#aab4c0', accent: '#d8e0ea' },
  'overcast.cold': { top: '#566a82', bottom: '#b6c5d6', accent: '#e3ecf7' },
  'overcast.humid': { top: '#66776f', bottom: '#b2bcae', accent: '#dfe8d8' },

  'fog.fog': { top: '#86939f', bottom: '#d1d8de', accent: '#f0f4f7' },
  'fog.freezing': { top: '#89a2b6', bottom: '#dae7f0', accent: '#ffffff' },

  'drizzle.light': { top: '#5d89a0', bottom: '#a7c8d6', accent: '#cfe9f4' },
  'drizzle.steady': { top: '#4c7a94', bottom: '#90b5c7', accent: '#bfe0ef' },
  'drizzle.freezing': { top: '#688db0', bottom: '#bad4e8', accent: '#e6f3fc' },

  'rain.light': { top: '#43668d', bottom: '#8cafcd', accent: '#a9d6ff' },
  'rain.steady': { top: '#223e60', bottom: '#4b6d92', accent: '#9fcfff' },
  'rain.heavy': { top: '#172a41', bottom: '#35506b', accent: '#86bff5' },
  'rain.freezing': { top: '#486a8c', bottom: '#a6bfd6', accent: '#d6ecff' },

  // Snow skies are the whitest of all; their glass is allowed to be a little denser (see maxClearAlpha).
  'snow.light': { top: '#a9bfdc', bottom: '#f4f8fd', accent: '#ffffff' },
  'snow.steady': { top: '#9bb2d1', bottom: '#e9f0f9', accent: '#ffffff' },
  'snow.heavy': { top: '#8197b8', bottom: '#d8e3f0', accent: '#f4f9ff' },
  'snow.grains': { top: '#b3c6de', bottom: '#f6f9fd', accent: '#ffffff' },

  'storm.thunder': { top: '#2b2247', bottom: '#5a4b85', accent: '#c9a8ff' },
  'storm.hail': { top: '#222a3c', bottom: '#4d5e76', accent: '#b8d4ff' },
}

/** Night: much darker, a touch less saturated, pulled toward deep indigo. */
export function nightify(hex: string): string {
  const [h, s, l] = hexToHsl(hex)
  return hslToHex([pullHue(h, 232, 0.28), s * 0.85, l * 0.3 + 0.02])
}

const WIND_DIM: Record<WindLevel, number> = { calm: 0, breezy: 0.25, windy: 0.6, gale: 1 }

/** Wind greys the colours and dims them. `amount` is 0 (none) to 1 (gale). */
export function dim(hex: string, amount: number): string {
  if (amount <= 0) return hex
  const [h, s, l] = hexToHsl(hex)
  return hslToHex([h, s * (1 - 0.62 * amount), l * (1 - 0.14 * amount)])
}

export interface Palette {
  /** type.situation.daylight.wind, also used as the data-sky attribute. */
  key: string
  top: string
  bottom: string
  accent: string
  /** Sun or moon glow colour, if this sky has one. */
  glow: string | null
  ink: string
  /** Base colour the glass is mixed from, and how opaque it is. */
  tint: string
  alpha: number
  /** Opacity for popovers that sit over other tiles. */
  alphaDense: number
}

const WHITE: RGB = [255, 255, 255]
const INK = '#ffffff'
// These mirror the CSS and are what the contrast tests hold every palette to.
export const SECONDARY_INK = 0.84
export const SHEEN = 0.12
export const PARTICLE_LIGHTENING = 0.12
/** How far the sun or moon halo, blurred under the glass, can lighten what is behind a tile. */
export const GLOW_LIGHTENING = 0.3
export const MIN_CONTRAST = 4.5
export const MAX_ALPHA = 0.6

/** Sky colours behind the glass in the worst case: top, middle and bottom, with and without bright particles. */
export function backdropSamples(top: string, bottom: string, glow: string | null = null): RGB[] {
  const stops = [hexToRgb(top), mix(hexToRgb(top), hexToRgb(bottom), 0.5), hexToRgb(bottom)]
  const samples = stops.flatMap((c) => [c, mix(c, WHITE, PARTICLE_LIGHTENING)])
  // A pale halo behind the glass lightens it: the worst case for light ink.
  if (glow) samples.push(...stops.map((c) => mix(c, hexToRgb(glow), GLOW_LIGHTENING)))
  return samples
}

/** Worst contrast (primary and secondary ink) of ink over glass over every sample. */
export function glassContrast(
  samples: RGB[],
  ink: RGB,
  tint: RGB,
  alpha: number,
  sheen: boolean,
): number {
  let worst = Infinity
  for (const sample of samples) {
    const glass = mix(sample, tint, alpha)
    const surface = sheen ? mix(glass, WHITE, SHEEN) : glass
    worst = Math.min(
      worst,
      contrast(ink, surface),
      contrast(mix(surface, ink, SECONDARY_INK), surface),
    )
  }
  return worst
}

/** The colour as it will actually be stored (hex), so what is solved is exactly what ships. */
const storable = (rgb: RGB): RGB => hexToRgb(rgbToHex(rgb))

/** Light ink on clear dark glass: the lowest opacity (whole percent) that still passes AA. */
function solveGlass(top: string, bottom: string, glow: string | null, limit = MAX_ALPHA) {
  const samples = backdropSamples(top, bottom, glow)
  // The white sheen works against light ink, so it is part of the model.
  const tint = storable(hslToRgb([hexToHsl(top)[0], 0.5, 0.07]))
  let percent = 10
  while (
    percent < limit * 100 &&
    glassContrast(samples, WHITE, tint, percent / 100, true) < MIN_CONTRAST
  ) {
    percent++
  }
  const alpha = percent / 100
  return { tint: rgbToHex(tint), alpha, alphaDense: clamp(alpha + 0.35, 0, 0.9) }
}

/** The glass stays clear: past this opacity the sky itself is deepened instead. */
export const MAX_CLEAR_ALPHA = 0.45
/** Snow is the exception: a white sky needs smoked glass for white text to stay readable. */
export const MAX_SNOW_ALPHA = 0.72

export function maxClearAlpha(c: Pick<WeatherCase, 'type'>): number {
  return c.type === 'snow' ? MAX_SNOW_ALPHA : MAX_CLEAR_ALPHA
}
const DEEPEN_STEP = 0.97
const MAX_DEEPEN_STEPS = 40

/** One step darker, a hair more saturated so a deepened sky stays colourful. */
function deepen(hex: string, steps: number): string {
  const [h, s, l] = hexToHsl(hex)
  return hslToHex([h, Math.min(1, s * 1.01 ** steps), l * DEEPEN_STEP ** steps])
}

/** How many steps darker a pair of sky colours must be for clear glass to be enough. */
function stepsNeeded(top: string, bottom: string, glow: string | null, ceiling: number): number {
  let steps = 0
  while (
    steps < MAX_DEEPEN_STEPS &&
    solveGlass(deepen(top, steps), deepen(bottom, steps), glow, MAX_SNOW_ALPHA).alpha > ceiling
  ) {
    steps++
  }
  return steps
}

export function paletteKey(c: WeatherCase): string {
  return `${c.type}.${c.situation}.${c.daylight}.${c.wind}`
}

function hasCelestialBody(c: WeatherCase): boolean {
  return c.type === 'clear' || c.type === 'partly-cloudy'
}

const MOON = '#dfe8ff'
const NIGHT_ACCENT = '#b9c9ff'

export function buildPalette(c: WeatherCase): Palette {
  const base = BASE[`${c.type}.${c.situation}`]
  if (!base) throw new Error(`No palette for ${c.type}.${c.situation}`)

  const night = c.daylight === 'night'
  const dimming = WIND_DIM[c.wind]
  const phase = (hex: string) => (night ? nightify(hex) : hex)

  // The text is always white. A bright sky would need heavy, milky glass for that, so the sky is
  // deepened until clear glass is enough. The depth is worked out before the wind greys it, so a
  // windier sky is never lighter than a calmer one.
  const glow = hasCelestialBody(c) ? dim(night ? MOON : base.accent, dimming * 0.7) : null
  const ceiling = maxClearAlpha(c)
  const steps = stepsNeeded(phase(base.top), phase(base.bottom), glow, ceiling)
  const shade = (hex: string) => dim(deepen(phase(hex), steps), dimming)
  let top = shade(base.top)
  let bottom = shade(base.bottom)
  let glass = solveGlass(top, bottom, glow, MAX_SNOW_ALPHA)
  // Greying can nudge the result just over the limit: finish with a few more steps.
  for (let extra = 1; extra <= 10 && glass.alpha > ceiling; extra++) {
    top = dim(deepen(phase(base.top), steps + extra), dimming)
    bottom = dim(deepen(phase(base.bottom), steps + extra), dimming)
    glass = solveGlass(top, bottom, glow, MAX_SNOW_ALPHA)
  }
  const accent = dim(
    night ? rgbToHex(mix(hexToRgb(base.accent), hexToRgb(NIGHT_ACCENT), 0.55)) : base.accent,
    dimming * 0.7,
  )

  return {
    key: paletteKey(c),
    top,
    bottom,
    accent,
    glow,
    ink: INK,
    ...solveGlass(top, bottom, glow, MAX_SNOW_ALPHA),
  }
}

const toTriple = (hex: string) => hexToRgb(hex).map(Math.round).join(' ')

/** CSS custom properties for a palette. Set through the CSSOM, so they are CSP-safe. */
export function paletteVars(p: Palette, glow: Position = DEFAULT_GLOW): Record<string, string> {
  return {
    '--sky-top': p.top,
    '--sky-bottom': p.bottom,
    '--accent': p.accent,
    '--ink': p.ink,
    // Text that sits on an ink-coloured surface (the active unit pill, solid buttons).
    '--ink-inverse': '#0b1726',
    '--glass-tint': p.tint,
    '--glass-alpha': String(p.alpha),
    '--glass-alpha-dense': String(p.alphaDense),
    '--glow-opacity': p.glow ? '1' : '0',
    '--glow-rgb': toTriple(p.glow ?? '#000000'),
    '--glow-x': `${glow.left}%`,
    '--glow-y': `${glow.top}%`,
    '--edge-outer': 'rgb(0 0 0 / 0.30)',
    '--edge-inner': 'rgb(255 255 255 / 0.55)',
  }
}

export type { Daylight }
