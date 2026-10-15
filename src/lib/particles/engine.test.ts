import { describe, expect, it } from 'vitest'
import {
  createSystem,
  drawSystem,
  HANDLERS,
  makeBolt,
  MAX_FLASH_ALPHA,
  MIN_FLASH_GAP,
  stepSystem,
} from './engine'
import { mulberry32 } from './rng'
import type { ParticleKind, ParticleStyle, Wind } from './types'

const ALL_KINDS = Object.keys(HANDLERS) as ParticleKind[]
const STYLE: ParticleStyle = { night: false, accent: '#ffd54a', cloud: [220, 230, 240] }
const CALM: Wind = { dir: 1, strength: 0.1 }
const GALE: Wind = { dir: -1, strength: 1 }

/** A canvas context that accepts any call, and records the fill and stroke alphas it was given. */
function fakeContext() {
  const alphas: number[] = []
  const calls: string[] = []
  const gradient = { addColorStop: () => {} }
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(target, prop: string) {
      if (prop in target) return target[prop]
      if (prop === 'createRadialGradient' || prop === 'createLinearGradient') return () => gradient
      return (...args: unknown[]) => {
        calls.push(prop)
        void args
      }
    },
    set(target, prop: string, value) {
      target[prop] = value
      if ((prop === 'fillStyle' || prop === 'strokeStyle') && typeof value === 'string') {
        const m = /rgba\(\d+,\d+,\d+,([\d.]+)\)/.exec(value)
        if (m) alphas.push(Number(m[1]))
      }
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, alphas, calls }
}

describe('particle system', () => {
  it.each(ALL_KINDS)('%s: creates particles, stays inside bounds, and draws', (kind) => {
    const rng = mulberry32(7)
    const sys = createSystem(
      [{ kind, count: 60 }],
      kind === 'blizzard' ? GALE : CALM,
      1280,
      800,
      rng,
    )
    const expected = kind === 'lightning' ? 0 : Math.round(60 * 1)
    expect(sys.layers[0].particles).toHaveLength(expected)

    // two simulated minutes at 60 fps: nothing may become NaN or run away
    for (let i = 0; i < 7200; i++) stepSystem(sys, 1 / 60, rng)
    for (const p of sys.layers[0].particles) {
      for (const n of [p.x, p.y, p.vx, p.vy, p.size, p.alpha]) expect(Number.isFinite(n)).toBe(true)
      expect(p.x).toBeGreaterThan(-1000)
      expect(p.x).toBeLessThan(2300)
      expect(p.y).toBeGreaterThan(-1000)
      expect(p.y).toBeLessThan(1800)
    }

    const { ctx, calls } = fakeContext()
    expect(() => drawSystem(ctx, sys, STYLE)).not.toThrow()
    expect(calls).toContain('clearRect')
  })

  it.each(ALL_KINDS)('%s: also behaves in a gale from the other side', (kind) => {
    const rng = mulberry32(11)
    const sys = createSystem([{ kind, count: 40 }], GALE, 800, 600, rng)
    for (let i = 0; i < 1800; i++) stepSystem(sys, 1 / 60, rng)
    for (const p of sys.layers[0].particles) {
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true)
    }
  })

  it('is deterministic for a given seed', () => {
    const run = () => {
      const rng = mulberry32(42)
      const sys = createSystem(
        [
          { kind: 'rain', count: 50 },
          { kind: 'snow', count: 30 },
        ],
        CALM,
        1000,
        700,
        rng,
      )
      for (let i = 0; i < 300; i++) stepSystem(sys, 1 / 60, rng)
      return sys.layers.map((l) => l.particles.map((p) => [p.x, p.y]))
    }
    expect(run()).toEqual(run())
  })

  it('scales the particle count with the screen area, within limits', () => {
    const count = (w: number, h: number) =>
      createSystem([{ kind: 'rain', count: 100 }], CALM, w, h, mulberry32(1)).layers[0].particles
        .length
    expect(count(1280, 800)).toBe(100)
    expect(count(390, 844)).toBeLessThan(100)
    expect(count(390, 844)).toBeGreaterThanOrEqual(45) // never starves a phone
    expect(count(3840, 2160)).toBeLessThanOrEqual(140) // never floods a 4K screen
  })

  it('ignores a huge time step (a background tab coming back) instead of teleporting', () => {
    const rng = mulberry32(3)
    const sys = createSystem([{ kind: 'rain', count: 30 }], CALM, 1000, 700, rng)
    const before = sys.layers[0].particles.map((p) => p.y)
    stepSystem(sys, 60, rng)
    expect(sys.time).toBeLessThanOrEqual(0.05 + 1e-9)
    // every drop either moved one clamped step (<= speed * 0.05) or landed and respawned above the screen
    sys.layers[0].particles.forEach((p, i) => {
      const moved = Math.abs(p.y - before[i])
      expect(moved < 100 || p.y < 0, `particle ${i} moved ${moved}`).toBe(true)
    })
  })

  it('draws rain at a slant that follows the wind', () => {
    const tilt = (wind: Wind) => {
      const sys = createSystem([{ kind: 'rain', count: 30 }], wind, 1000, 700, mulberry32(5))
      return sys.layers[0].particles.reduce((sum, p) => sum + p.vx, 0)
    }
    expect(tilt({ dir: 1, strength: 1 })).toBeGreaterThan(0)
    expect(tilt({ dir: -1, strength: 1 })).toBeLessThan(0)
    expect(Math.abs(tilt({ dir: 1, strength: 1 }))).toBeGreaterThan(
      Math.abs(tilt({ dir: 1, strength: 0.1 })),
    )
  })

  it('rain lands and splashes, and hail bounces before respawning', () => {
    const rng = mulberry32(9)
    const rain = createSystem([{ kind: 'rain', count: 80 }], CALM, 1000, 700, rng)
    let max = 0
    for (let i = 0; i < 600; i++) {
      stepSystem(rain, 1 / 60, rng)
      max = Math.max(max, rain.layers[0].state.splashes.length)
    }
    expect(max).toBeGreaterThan(0)
    expect(max).toBeLessThanOrEqual(36)

    const hail = createSystem([{ kind: 'hail', count: 40 }], CALM, 1000, 700, rng)
    let bounced = 0
    for (let i = 0; i < 600; i++) {
      stepSystem(hail, 1 / 60, rng)
      bounced = Math.max(
        bounced,
        hail.layers[0].particles.filter((p) => p.aux === 1 && p.vy < 0).length,
      )
    }
    expect(bounced).toBeGreaterThan(0)
  })
})

describe('lightning stays safe for people sensitive to flashing', () => {
  function simulate(seconds: number, seed: number) {
    const rng = mulberry32(seed)
    const sys = createSystem([{ kind: 'lightning', count: 1 }], CALM, 1280, 800, rng)
    const { ctx, alphas } = fakeContext()
    const flashTimes: number[] = []
    let wasFlashing = false
    let peak = 0
    for (let i = 0; i < seconds * 60; i++) {
      stepSystem(sys, 1 / 60, rng)
      const flashing = sys.layers[0].state.flash > 0.5
      if (flashing && !wasFlashing) flashTimes.push(sys.time)
      wasFlashing = flashing
      if (i % 3 === 0) {
        alphas.length = 0
        drawSystem(ctx, sys, STYLE)
        peak = Math.max(peak, ...alphas.filter((a) => a <= MAX_FLASH_ALPHA + 1e-9))
      }
    }
    return { flashTimes, peak }
  }

  it('flashes are rare and spaced well apart', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { flashTimes } = simulate(180, seed)
      expect(flashTimes.length).toBeGreaterThan(5) // it does storm
      for (let i = 1; i < flashTimes.length; i++) {
        expect(flashTimes[i] - flashTimes[i - 1], `seed ${seed}`).toBeGreaterThanOrEqual(
          MIN_FLASH_GAP,
        )
      }
    }
  })

  it('the screen flash is never brighter than the limit', () => {
    expect(MAX_FLASH_ALPHA).toBeLessThanOrEqual(0.12)
    const rng = mulberry32(8)
    const sys = createSystem([{ kind: 'lightning', count: 1 }], CALM, 1280, 800, rng)
    sys.layers[0].state.flash = 1
    const seen: number[] = []
    const ctx = new Proxy(
      {},
      {
        get: () => () => {},
        set: (_t, prop: string, value: unknown) => {
          if (prop === 'fillStyle' && typeof value === 'string')
            seen.push(Number(/,([\d.]+)\)$/.exec(value)?.[1]))
          return true
        },
      },
    ) as unknown as CanvasRenderingContext2D
    drawSystem(ctx, sys, STYLE)
    expect(Math.max(...seen)).toBeLessThanOrEqual(MAX_FLASH_ALPHA)
  })

  it('a bolt is a jagged line from the sky downward', () => {
    const bolt = makeBolt(1280, 800, mulberry32(4))
    expect(bolt.points[0][1]).toBe(0)
    expect(bolt.points.length).toBeGreaterThan(20)
    const ys = bolt.points.map((p) => p[1])
    expect(Math.max(...ys)).toBeGreaterThan(800 * 0.4)
    expect(Math.max(...ys)).toBeLessThan(800)
    const xs = new Set(bolt.points.map((p) => Math.round(p[0])))
    expect(xs.size).toBeGreaterThan(10) // jagged, not a straight line
  })
})

describe('shooting stars', () => {
  it('appear now and then and do not pile up', () => {
    const rng = mulberry32(6)
    const sys = createSystem([{ kind: 'stars', count: 90 }], CALM, 1280, 800, rng)
    let seen = 0
    let was = false
    for (let i = 0; i < 60 * 120; i++) {
      stepSystem(sys, 1 / 60, rng)
      const now = sys.layers[0].state.shooting !== null
      if (now && !was) seen++
      was = now
    }
    expect(seen).toBeGreaterThan(3)
    expect(seen).toBeLessThan(15)
  })
})
