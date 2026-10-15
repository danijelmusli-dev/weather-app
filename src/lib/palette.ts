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

  'snow.light': { top: '#7894b8', bottom: '#e2edf9', accent: '#ffffff' },
  'snow.steady': { top: '#6a86ab', bottom: '#cfdff0', accent: '#ffffff' },
  'snow.heavy': { top: '#596f90', bottom: '#b9c8de', accent: '#f4f9ff' },
  'snow.grains': { top: '#88a0bd', bottom: '#e6eef7', accent: '#ffffff' },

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

export type InkTone = 'light' | 'dark'

export interface Palette {
  /** type.situation.daylight.wind, also used as the data-sky attribute. */
  key: string
  top: string
  bottom: string
  accent: string
  /** Sun or moon glow colour, if this sky has one. */
  glow: string | null
  inkTone: InkTone
  ink: string
  /** Base colour the glass is mixed from, and how opaque it is. */
  tint: string
  alpha: number
  /** Opacity for popovers that sit over other tiles. */
  alphaDense: number
}

const WHITE: RGB = [255, 255, 255]
const INK_DARK = '#0b1726'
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

function solveGlass(top: string, bottom: string, glow: string | null) {
  const [hue] = hexToHsl(top)
  const samples = backdropSamples(top, bottom, glow)

  const candidates = [
    // Light ink on clear dark glass. The white sheen works against it, so it is part of the model.
    {
      tone: 'light' as const,
      ink: WHITE,
      inkHex: '#ffffff',
      tint: storable(hslToRgb([hue, 0.5, 0.07])),
      sheen: true,
      samples,
    },
    // Dark ink on clear light glass. Bright particles only help it, so model the plain sky.
    {
      tone: 'dark' as const,
      ink: hexToRgb(INK_DARK),
      inkHex: INK_DARK,
      tint: storable(hslToRgb([hue, 0.35, 0.97])),
      sheen: false,
      samples: backdropSamples(top, bottom).filter((_, i) => i % 2 === 0),
    },
  ]

  const solved = candidates.map((c) => {
    // Whole percent steps, so the stored opacity is exactly the one that was tested.
    let percent = 10
    while (
      percent < MAX_ALPHA * 100 &&
      glassContrast(c.samples, c.ink, c.tint, percent / 100, c.sheen) < MIN_CONTRAST
    ) {
      percent++
    }
    return { ...c, alpha: percent / 100 }
  })

  // The most transparent glass wins; a tie goes to light ink.
  const best = solved[0].alpha <= solved[1].alpha ? solved[0] : solved[1]
  return {
    inkTone: best.tone,
    ink: best.inkHex,
    tint: rgbToHex(best.tint),
    alpha: best.alpha,
    alphaDense: clamp(best.alpha + 0.35, 0, 0.9),
  }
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
  const shade = (hex: string) => dim(night ? nightify(hex) : hex, dimming)

  const top = shade(base.top)
  const bottom = shade(base.bottom)
  const accent = dim(
    night ? rgbToHex(mix(hexToRgb(base.accent), hexToRgb(NIGHT_ACCENT), 0.55)) : base.accent,
    dimming * 0.7,
  )
  const glow = hasCelestialBody(c) ? dim(night ? MOON : base.accent, dimming * 0.7) : null

  return { key: paletteKey(c), top, bottom, accent, glow, ...solveGlass(top, bottom, glow) }
}

const toTriple = (hex: string) => hexToRgb(hex).map(Math.round).join(' ')

/** CSS custom properties for a palette. Set through the CSSOM, so they are CSP-safe. */
export function paletteVars(p: Palette, glow: Position = DEFAULT_GLOW): Record<string, string> {
  const light = p.inkTone === 'light'
  return {
    '--sky-top': p.top,
    '--sky-bottom': p.bottom,
    '--accent': p.accent,
    '--ink': p.ink,
    // Text that sits on an ink-coloured surface (the active unit pill, solid buttons).
    '--ink-inverse': light ? '#0b1726' : '#ffffff',
    '--glass-tint': p.tint,
    '--glass-alpha': String(p.alpha),
    '--glass-alpha-dense': String(p.alphaDense),
    '--glow-opacity': p.glow ? '1' : '0',
    '--glow-rgb': toTriple(p.glow ?? '#000000'),
    '--glow-x': `${glow.left}%`,
    '--glow-y': `${glow.top}%`,
    // Light glass needs a darker outer edge to be seen against a bright sky; dark glass a deeper one.
    '--edge-outer': light ? 'rgb(0 0 0 / 0.30)' : 'rgb(11 23 38 / 0.18)',
    '--edge-inner': light ? 'rgb(255 255 255 / 0.55)' : 'rgb(255 255 255 / 0.85)',
  }
}

export type { Daylight }
