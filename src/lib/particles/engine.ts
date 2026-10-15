import { range } from './rng'
import type {
  Bolt,
  Layer,
  Particle,
  ParticleKind,
  ParticleSpec,
  ParticleStyle,
  Rng,
  System,
  Wind,
} from './types'

type Ctx = CanvasRenderingContext2D

const REFERENCE_AREA = 1280 * 800
const TAU = Math.PI * 2
const MAX_STEP = 0.05 // seconds: a long pause (background tab) must not teleport particles

/** Lightning is a slow, dim flash: never brighter than this, and never more than one per MIN_FLASH_GAP. */
export const MAX_FLASH_ALPHA = 0.12
export const MIN_FLASH_GAP = 3

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const sign = (n: number) => (n < 0 ? -1 : 1)

function areaScale(width: number, height: number): number {
  return clamp((width * height) / REFERENCE_AREA, 0.45, 1.4)
}

const blank = (): Particle => ({
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  size: 1,
  alpha: 1,
  phase: 0,
  life: 0,
  maxLife: 1,
  land: 0,
  len: 0,
  aux: 0,
})

/** Which way things drift: the wind's direction, or to the right when it is nearly still. */
const driftDir = (wind: Wind) => (Math.abs(wind.dir * wind.strength) < 0.05 ? 1 : sign(wind.dir))
const drift = (wind: Wind) => wind.dir * wind.strength

const rgba = (r: number, g: number, b: number, a: number) => `rgba(${r},${g},${b},${a.toFixed(3)})`

function glow(ctx: Ctx, x: number, y: number, radius: number, color: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, withAlpha(color, alpha))
  g.addColorStop(1, withAlpha(color, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, TAU)
  ctx.fill()
}

function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1, 7), 16)
  return rgba((n >> 16) & 255, (n >> 8) & 255, n & 255, alpha)
}

interface Handler {
  spawn: (p: Particle, sys: System, rng: Rng, initial: boolean, spec: ParticleSpec) => void
  step?: (p: Particle, dt: number, sys: System, rng: Rng, layer: Layer) => void
  stepLayer?: (layer: Layer, dt: number, sys: System, rng: Rng) => void
  draw: (ctx: Ctx, layer: Layer, sys: System, style: ParticleStyle) => void
  /** Overrides the number of particles (lightning has none: it is one bolt). */
  count?: (spec: ParticleSpec) => number
}

// ---------- shared pieces ----------

/** A falling streak that lands somewhere on a ground plane and then respawns above. */
function spawnFall(
  p: Particle,
  sys: System,
  rng: Rng,
  initial: boolean,
  o: {
    len: [number, number]
    speed: [number, number]
    alpha: [number, number]
    width: [number, number]
    push: number
  },
) {
  const { width, height, wind } = sys
  p.len = range(rng, ...o.len)
  p.vy = range(rng, ...o.speed)
  p.vx = drift(wind) * o.push + range(rng, -6, 6)
  p.alpha = range(rng, ...o.alpha)
  p.size = range(rng, ...o.width)
  p.land = range(rng, 0.72, 1) * height
  p.x = range(rng, -120, width + 120)
  p.y = initial ? range(rng, -height * 0.1, p.land) : -p.len
}

function stepFall(
  p: Particle,
  dt: number,
  sys: System,
  rng: Rng,
  layer: Layer,
  splash: boolean,
  respawn: Handler['spawn'],
) {
  p.x += p.vx * dt
  p.y += p.vy * dt
  if (p.y >= p.land) {
    if (splash && layer.state.splashes.length < 36)
      layer.state.splashes.push({ x: p.x, y: p.land, age: 0 })
    respawn(p, sys, rng, false, layer.spec)
  }
}

function drawStreaks(ctx: Ctx, layer: Layer, color: [number, number, number]) {
  ctx.lineCap = 'round'
  for (const p of layer.particles) {
    const speed = Math.hypot(p.vx, p.vy) || 1
    const k = p.len / speed
    ctx.strokeStyle = rgba(color[0], color[1], color[2], p.alpha)
    ctx.lineWidth = p.size
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(p.x - p.vx * k, p.y - p.vy * k)
    ctx.stroke()
  }
}

function stepSplashes(layer: Layer, dt: number) {
  const s = layer.state.splashes
  for (const splash of s) splash.age += dt
  layer.state.splashes = s.filter((x) => x.age < 0.35)
}

function drawSplashes(ctx: Ctx, layer: Layer) {
  for (const s of layer.state.splashes) {
    const t = s.age / 0.35
    const rx = 2 + t * 20
    ctx.strokeStyle = rgba(255, 255, 255, (1 - t) * 0.45)
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(s.x, s.y, rx, rx * 0.28, 0, 0, TAU)
    ctx.stroke()
  }
}

const wrapX = (p: Particle, width: number, margin: number) => {
  if (p.x > width + margin) p.x = -margin
  else if (p.x < -margin) p.x = width + margin
}

// ---------- the effects ----------

const motes: Handler = {
  spawn(p, sys, rng, initial) {
    p.x = range(rng, 0, sys.width)
    p.y = initial ? range(rng, 0, sys.height) : sys.height + 12
    p.vy = -range(rng, 6, 16)
    p.vx = range(rng, -4, 4) + drift(sys.wind) * 30
    p.size = range(rng, 2, 6)
    p.alpha = range(rng, 0.25, 0.7)
    p.phase = range(rng, 0, TAU)
  },
  step(p, dt, sys, rng) {
    p.x += (p.vx + Math.sin(sys.time * 0.7 + p.phase) * 6) * dt
    p.y += p.vy * dt
    if (p.y < -12) motes.spawn(p, sys, rng, false, { kind: 'motes', count: 0 })
    wrapX(p, sys.width, 12)
  },
  draw(ctx, layer, sys, style) {
    ctx.globalCompositeOperation = 'lighter'
    for (const p of layer.particles) {
      const pulse = 0.55 + 0.45 * Math.sin(sys.time * 0.8 + p.phase)
      glow(ctx, p.x, p.y, p.size * 3.2, style.accent, p.alpha * pulse)
    }
  },
}

const pollen: Handler = {
  spawn(p, sys, rng, initial) {
    p.x = initial ? range(rng, 0, sys.width) : -10
    p.y = range(rng, 0, sys.height)
    p.vx = range(rng, 8, 22) + Math.abs(drift(sys.wind)) * 70
    p.vy = range(rng, -4, 6)
    p.aux = rng() // above 0.85 it is a dandelion seed with fluff
    p.size = p.aux > 0.85 ? range(rng, 3, 5) : range(rng, 0.8, 2.2)
    p.alpha = range(rng, 0.4, 0.85)
    p.phase = range(rng, 0, TAU)
  },
  step(p, dt, sys) {
    p.x += p.vx * dt * driftDir(sys.wind)
    p.y += (p.vy + Math.sin(sys.time * 1.3 + p.phase) * 10) * dt
    wrapX(p, sys.width, 12)
    if (p.y < -10) p.y = sys.height + 10
    if (p.y > sys.height + 10) p.y = -10
  },
  draw(ctx, layer, sys) {
    for (const p of layer.particles) {
      ctx.fillStyle = rgba(255, 247, 190, p.alpha)
      if (p.aux > 0.85) {
        ctx.strokeStyle = rgba(255, 252, 225, p.alpha * 0.8)
        ctx.lineWidth = 0.6
        const spin = sys.time * 0.5 + p.phase
        for (let i = 0; i < 6; i++) {
          const a = spin + (i * TAU) / 6
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(p.x + Math.cos(a) * p.size * 2.2, p.y + Math.sin(a) * p.size * 2.2)
          ctx.stroke()
        }
      }
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size * 0.6, 0, TAU)
      ctx.fill()
    }
  },
}

const fireflies: Handler = {
  spawn(p, sys, rng) {
    p.x = range(rng, 0, sys.width)
    p.y = range(rng, sys.height * 0.4, sys.height)
    p.size = range(rng, 1.6, 3)
    p.phase = range(rng, 0, TAU)
    p.aux = range(rng, 0.5, 1.2)
  },
  step(p, dt, sys) {
    p.x += Math.cos(sys.time * 0.5 + p.phase) * 14 * dt
    p.y += Math.sin(sys.time * 0.4 + p.phase * 1.7) * 10 * dt
    wrapX(p, sys.width, 10)
    p.y = clamp(p.y, sys.height * 0.3, sys.height + 10)
  },
  draw(ctx, layer, sys) {
    ctx.globalCompositeOperation = 'lighter'
    for (const p of layer.particles) {
      const blink = Math.max(0, Math.sin(sys.time * p.aux + p.phase)) ** 3
      if (blink > 0.02) glow(ctx, p.x, p.y, p.size * 5, '#e6ff8a', blink * 0.85)
    }
  },
}

const heat: Handler = {
  spawn(p, sys, rng, initial) {
    p.x = range(rng, 0, sys.width)
    p.y = initial ? range(rng, 0, sys.height) : sys.height + 12
    p.vy = -range(rng, 22, 50)
    p.size = range(rng, 3, 9)
    p.alpha = range(rng, 0.18, 0.45)
    p.phase = range(rng, 0, TAU)
  },
  step(p, dt, sys, rng) {
    p.y += p.vy * dt
    p.x += (Math.sin(sys.time * 1.2 + p.phase) * 14 + drift(sys.wind) * 40) * dt
    if (p.y < -12) heat.spawn(p, sys, rng, false, { kind: 'heat', count: 0 })
    wrapX(p, sys.width, 12)
  },
  draw(ctx, layer, sys, style) {
    for (const p of layer.particles) {
      const fade = clamp(p.y / sys.height, 0, 1) // fades as it rises
      glow(ctx, p.x, p.y, p.size * 2.4, style.accent, p.alpha * fade)
    }
  },
}

const frost: Handler = {
  spawn(p, sys, rng, initial) {
    p.x = range(rng, 0, sys.width)
    p.y = range(rng, 0, sys.height)
    p.size = range(rng, 3, 8)
    p.maxLife = range(rng, 1.6, 3.6)
    p.life = initial ? range(rng, 0, p.maxLife) : 0
    p.phase = range(rng, 0, TAU)
  },
  step(p, dt, sys, rng) {
    p.life += dt
    p.y += 5 * dt
    if (p.life > p.maxLife) frost.spawn(p, sys, rng, false, { kind: 'frost', count: 0 })
  },
  draw(ctx, layer) {
    ctx.lineCap = 'round'
    for (const p of layer.particles) {
      const a = Math.sin(Math.PI * clamp(p.life / p.maxLife, 0, 1))
      if (a < 0.02) continue
      ctx.strokeStyle = rgba(255, 255, 255, a * 0.9)
      ctx.lineWidth = 1
      const s = p.size * (0.6 + 0.4 * a)
      ctx.beginPath()
      ctx.moveTo(p.x - s, p.y)
      ctx.lineTo(p.x + s, p.y)
      ctx.moveTo(p.x, p.y - s)
      ctx.lineTo(p.x, p.y + s)
      ctx.stroke()
      glow(ctx, p.x, p.y, s * 1.6, '#ffffff', a * 0.35)
    }
  },
}

const stars: Handler = {
  spawn(p, sys, rng) {
    p.x = range(rng, 0, sys.width)
    p.y = range(rng, 0, sys.height * 0.78)
    p.size = range(rng, 0.5, 1.7)
    p.phase = range(rng, 0, TAU)
    p.aux = range(rng, 0.6, 2.2)
  },
  stepLayer(layer, dt, sys, rng) {
    const st = layer.state
    if (!st.shooting && sys.time >= st.nextAt) {
      const dirX = rng() < 0.5 ? -1 : 1
      st.shooting = {
        x: range(rng, sys.width * 0.15, sys.width * 0.85),
        y: range(rng, sys.height * 0.04, sys.height * 0.3),
        vx: dirX * range(rng, 500, 800),
        vy: range(rng, 180, 320),
        ttl: 0.9,
      }
      st.nextAt = sys.time + range(rng, 9, 18)
    }
    if (st.shooting) {
      st.shooting.x += st.shooting.vx * dt
      st.shooting.y += st.shooting.vy * dt
      st.shooting.ttl -= dt
      if (st.shooting.ttl <= 0) st.shooting = null
    }
  },
  draw(ctx, layer, sys) {
    for (const p of layer.particles) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(sys.time * p.aux + p.phase))
      ctx.fillStyle = rgba(255, 255, 255, a)
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, TAU)
      ctx.fill()
    }
    const s = layer.state.shooting
    if (s) {
      const len = 140
      const speed = Math.hypot(s.vx, s.vy)
      const tx = s.x - (s.vx / speed) * len
      const ty = s.y - (s.vy / speed) * len
      const g = ctx.createLinearGradient(s.x, s.y, tx, ty)
      g.addColorStop(0, rgba(255, 255, 255, clamp(s.ttl / 0.5, 0, 1)))
      g.addColorStop(1, rgba(255, 255, 255, 0))
      ctx.strokeStyle = g
      ctx.lineWidth = 1.6
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(s.x, s.y)
      ctx.lineTo(tx, ty)
      ctx.stroke()
    }
  },
}

const clouds: Handler = {
  spawn(p, sys, rng, initial) {
    p.len = range(rng, 160, 300)
    p.y = range(rng, 0.03, 0.55) * sys.height
    p.x = initial ? range(rng, -p.len, sys.width) : -p.len
    p.vx = range(rng, 6, 16) * (1 + sys.wind.strength * 5) * driftDir(sys.wind)
    p.alpha = range(rng, 0.1, 0.22)
    const puffs: number[] = []
    for (let i = 0, n = 5 + Math.floor(rng() * 3); i < n; i++) {
      puffs.push(range(rng, -p.len * 0.5, p.len * 0.5), range(rng, -18, 10), range(rng, 28, 60))
    }
    p.puffs = puffs
  },
  step(p, dt, sys) {
    p.x += p.vx * dt
    if (p.vx > 0 && p.x > sys.width + p.len) p.x = -p.len
    if (p.vx < 0 && p.x < -p.len) p.x = sys.width + p.len
  },
  draw(ctx, layer, sys, style) {
    for (const p of layer.particles) {
      const puffs = p.puffs ?? []
      for (let i = 0; i < puffs.length; i += 3) {
        const g = ctx.createRadialGradient(
          p.x + puffs[i],
          p.y + puffs[i + 1],
          0,
          p.x + puffs[i],
          p.y + puffs[i + 1],
          puffs[i + 2],
        )
        g.addColorStop(0, rgba(style.cloud[0], style.cloud[1], style.cloud[2], p.alpha))
        g.addColorStop(1, rgba(style.cloud[0], style.cloud[1], style.cloud[2], 0))
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(p.x + puffs[i], p.y + puffs[i + 1], puffs[i + 2], 0, TAU)
        ctx.fill()
      }
    }
    void sys
  },
}

const fog: Handler = {
  spawn(p, sys, rng, initial) {
    p.len = range(rng, 0.7, 1.1) * sys.width
    p.size = range(rng, 120, 260)
    p.y = range(rng, 0.2, 0.9) * sys.height
    p.x = initial ? range(rng, -p.len * 0.3, sys.width) : -p.len
    p.vx = range(rng, 4, 10) * driftDir(sys.wind) * (1 + sys.wind.strength * 4)
    p.alpha = range(rng, 0.08, 0.16)
  },
  step(p, dt, sys) {
    p.x += p.vx * dt
    if (p.vx > 0 && p.x - p.len / 2 > sys.width) p.x = -p.len / 2
    if (p.vx < 0 && p.x + p.len / 2 < 0) p.x = sys.width + p.len / 2
  },
  draw(ctx, layer, sys, style) {
    for (const p of layer.particles) {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.scale(1, p.size / (p.len / 2))
      const r = p.len / 2
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
      g.addColorStop(0, rgba(style.cloud[0], style.cloud[1], style.cloud[2], p.alpha))
      g.addColorStop(1, rgba(style.cloud[0], style.cloud[1], style.cloud[2], 0))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, TAU)
      ctx.fill()
      ctx.restore()
    }
    void sys
  },
}

const FALL: Record<
  'drizzle' | 'rain' | 'downpour',
  {
    len: [number, number]
    speed: [number, number]
    alpha: [number, number]
    width: [number, number]
    push: number
  }
> = {
  drizzle: { len: [8, 16], speed: [380, 520], alpha: [0.22, 0.45], width: [0.7, 1], push: 260 },
  rain: { len: [16, 30], speed: [700, 950], alpha: [0.3, 0.6], width: [1, 1.5], push: 420 },
  downpour: { len: [26, 46], speed: [1100, 1500], alpha: [0.4, 0.7], width: [1.2, 2], push: 560 },
}

function fallHandler(kind: 'drizzle' | 'rain' | 'downpour', splash: boolean): Handler {
  const handler: Handler = {
    spawn: (p, sys, rng, initial) => spawnFall(p, sys, rng, initial, FALL[kind]),
    step: (p, dt, sys, rng, layer) => stepFall(p, dt, sys, rng, layer, splash, handler.spawn),
    stepLayer: (layer, dt) => stepSplashes(layer, dt),
    draw: (ctx, layer) => {
      drawStreaks(ctx, layer, [255, 255, 255])
      drawSplashes(ctx, layer)
    },
  }
  return handler
}

const sleet: Handler = {
  spawn(p, sys, rng, initial) {
    const pellet = rng() < 0.4
    spawnFall(
      p,
      sys,
      rng,
      initial,
      pellet
        ? { len: [0, 0], speed: [360, 520], alpha: [0.6, 0.9], width: [1.4, 2.6], push: 300 }
        : { len: [10, 18], speed: [520, 700], alpha: [0.3, 0.55], width: [0.9, 1.3], push: 340 },
    )
    p.aux = pellet ? 1 : 0
  },
  step: (p, dt, sys, rng, layer) => stepFall(p, dt, sys, rng, layer, false, sleet.spawn),
  draw(ctx, layer) {
    ctx.lineCap = 'round'
    for (const p of layer.particles) {
      if (p.aux === 1) {
        ctx.fillStyle = rgba(240, 248, 255, p.alpha)
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, TAU)
        ctx.fill()
      } else {
        const k = p.len / (Math.hypot(p.vx, p.vy) || 1)
        ctx.strokeStyle = rgba(205, 228, 255, p.alpha)
        ctx.lineWidth = p.size
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(p.x - p.vx * k, p.y - p.vy * k)
        ctx.stroke()
      }
    }
  },
}

function snowHandler(blizzard: boolean): Handler {
  const handler: Handler = {
    spawn(p, sys, rng, initial, spec) {
      const scale = spec.scale ?? 1
      p.size = range(rng, 1.2, 4.5) * scale
      p.vy = blizzard ? range(rng, 140, 280) : range(rng, 28, 60) + p.size * 10
      p.vx = blizzard ? drift(sys.wind) * 300 + driftDir(sys.wind) * 120 : drift(sys.wind) * 70
      p.alpha = p.size > 3 ? range(rng, 0.45, 0.7) : range(rng, 0.6, 0.95)
      p.aux = range(rng, 8, 26) // sway
      p.maxLife = range(rng, 0.4, 1.1) // sway frequency
      p.phase = range(rng, 0, TAU)
      p.x = range(rng, -80, sys.width + 80)
      p.y = initial ? range(rng, 0, sys.height) : -10
    },
    step(p, dt, sys, rng, layer) {
      p.x += (p.vx + Math.cos(sys.time * p.maxLife + p.phase) * p.aux) * dt
      p.y += p.vy * dt
      if (p.y > sys.height + 10) handler.spawn(p, sys, rng, false, layer.spec)
      wrapX(p, sys.width, 40)
    },
    draw(ctx, layer) {
      ctx.lineCap = 'round'
      for (const p of layer.particles) {
        if (blizzard) {
          const speed = Math.hypot(p.vx, p.vy) || 1
          const k = (speed * 0.03) / speed
          ctx.strokeStyle = rgba(255, 255, 255, p.alpha)
          ctx.lineWidth = Math.max(0.8, p.size * 0.8)
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(p.x - p.vx * k, p.y - p.vy * k)
          ctx.stroke()
        } else if (p.size > 2.6) {
          glow(ctx, p.x, p.y, p.size * 1.7, '#ffffff', p.alpha)
        } else {
          ctx.fillStyle = rgba(255, 255, 255, p.alpha)
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size, 0, TAU)
          ctx.fill()
        }
      }
    },
  }
  return handler
}

const GRAVITY = 2200

const hail: Handler = {
  spawn(p, sys, rng, initial) {
    p.size = range(rng, 2, 4.2)
    p.vy = range(rng, 900, 1250)
    p.vx = drift(sys.wind) * 200
    p.land = range(rng, 0.78, 1) * sys.height
    p.x = range(rng, -60, sys.width + 60)
    p.y = initial ? range(rng, -sys.height * 0.1, p.land) : -10
    p.aux = 0 // 0 falling, 1 bouncing
    p.life = 0
    p.alpha = 0.9
  },
  step(p, dt, sys, rng, layer) {
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.aux === 1) {
      p.vy += GRAVITY * dt
      p.life += dt
      p.alpha = Math.max(0, 0.9 - p.life * 1.6)
      if (p.life > 0.55 || p.alpha <= 0) hail.spawn(p, sys, rng, false, layer.spec)
    } else if (p.y >= p.land) {
      p.aux = 1
      p.vy = -p.vy * 0.3
      p.y = p.land
    }
  },
  draw(ctx, layer) {
    for (const p of layer.particles) {
      ctx.fillStyle = rgba(236, 246, 255, p.alpha)
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, TAU)
      ctx.fill()
      ctx.fillStyle = rgba(255, 255, 255, p.alpha)
      ctx.beginPath()
      ctx.arc(p.x - p.size * 0.3, p.y - p.size * 0.3, p.size * 0.35, 0, TAU)
      ctx.fill()
    }
  },
}

/** Jagged line by midpoint displacement. */
export function makeBolt(width: number, height: number, rng: Rng): Bolt {
  const x0 = range(rng, width * 0.15, width * 0.85)
  const x1 = x0 + range(rng, -120, 120)
  const y1 = height * range(rng, 0.45, 0.7)
  let points: [number, number][] = [
    [x0, 0],
    [x1, y1],
  ]
  let spread = height * 0.09
  for (let level = 0; level < 5; level++) {
    const next: [number, number][] = []
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, ay] = points[i]
      const [bx, by] = points[i + 1]
      next.push(points[i], [(ax + bx) / 2 + range(rng, -spread, spread), (ay + by) / 2])
    }
    next.push(points[points.length - 1])
    points = next
    spread *= 0.55
  }
  return { points, ttl: 0.32 }
}

const lightning: Handler = {
  count: () => 0,
  spawn() {},
  stepLayer(layer, dt, sys, rng) {
    const st = layer.state
    st.flash *= Math.exp(-dt * 7)
    if (st.bolt) {
      st.bolt.ttl -= dt
      if (st.bolt.ttl <= 0) st.bolt = null
    }
    if (sys.time >= st.nextAt) {
      if (sys.time - st.lastFlashAt >= MIN_FLASH_GAP) {
        st.bolt = makeBolt(sys.width, sys.height, rng)
        st.flash = 1
        st.lastFlashAt = sys.time
      }
      st.nextAt = sys.time + range(rng, 6, 13)
    }
  },
  draw(ctx, layer, sys) {
    const st = layer.state
    if (st.flash > 0.01) {
      ctx.fillStyle = rgba(205, 215, 255, st.flash * MAX_FLASH_ALPHA)
      ctx.fillRect(0, 0, sys.width, sys.height)
    }
    if (st.bolt) {
      const a = clamp(st.bolt.ttl / 0.18, 0, 1)
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      for (const [width, alpha] of [
        [6, 0.22],
        [2.2, 0.95],
      ] as const) {
        ctx.strokeStyle = rgba(235, 240, 255, alpha * a)
        ctx.shadowColor = '#aab8ff'
        ctx.shadowBlur = 16
        ctx.lineWidth = width
        ctx.beginPath()
        st.bolt.points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
        ctx.stroke()
      }
      ctx.shadowBlur = 0
    }
  },
}

const gusts: Handler = {
  spawn(p, sys, rng, initial) {
    const dir = driftDir(sys.wind)
    p.len = range(rng, 90, 260)
    p.vx = range(rng, 500, 900) * (0.5 + sys.wind.strength) * dir
    p.y = range(rng, 0, sys.height)
    p.alpha = range(rng, 0.08, 0.22)
    p.size = range(rng, 0.8, 1.6)
    p.aux = range(rng, 4, 14)
    p.x = initial ? range(rng, 0, sys.width) : dir > 0 ? -p.len : sys.width + p.len
  },
  step(p, dt, sys, rng, layer) {
    p.x += p.vx * dt
    if ((p.vx > 0 && p.x - p.len > sys.width) || (p.vx < 0 && p.x + p.len < 0)) {
      gusts.spawn(p, sys, rng, false, layer.spec)
    }
  },
  draw(ctx, layer) {
    ctx.lineCap = 'round'
    for (const p of layer.particles) {
      const dir = sign(p.vx)
      const tx = p.x - dir * p.len
      const g = ctx.createLinearGradient(p.x, p.y, tx, p.y)
      g.addColorStop(0, rgba(255, 255, 255, p.alpha))
      g.addColorStop(1, rgba(255, 255, 255, 0))
      ctx.strokeStyle = g
      ctx.lineWidth = p.size
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.quadraticCurveTo(p.x - (dir * p.len) / 2, p.y - p.aux, tx, p.y)
      ctx.stroke()
    }
  },
}

const LEAF_COLORS: [number, number, number][] = [
  [196, 214, 120],
  [230, 190, 100],
  [160, 200, 120],
]

const leaves: Handler = {
  spawn(p, sys, rng, initial) {
    const dir = driftDir(sys.wind)
    p.size = range(rng, 4, 8)
    p.vx = range(rng, 60, 180) * (0.6 + sys.wind.strength) * dir
    p.y = range(rng, 0.15, 1) * sys.height
    p.phase = range(rng, 0, TAU)
    p.aux = Math.floor(rng() * LEAF_COLORS.length)
    p.maxLife = range(rng, 2, 5) // spin speed
    p.alpha = range(rng, 0.55, 0.85)
    p.x = initial ? range(rng, 0, sys.width) : dir > 0 ? -20 : sys.width + 20
  },
  step(p, dt, sys, rng, layer) {
    p.x += p.vx * dt
    p.y += (Math.sin(sys.time * 2 + p.phase) * 40 + 18) * dt
    if (p.x > sys.width + 30 || p.x < -30 || p.y > sys.height + 20) {
      leaves.spawn(p, sys, rng, false, layer.spec)
    }
  },
  draw(ctx, layer, sys) {
    for (const p of layer.particles) {
      const c = LEAF_COLORS[p.aux] ?? LEAF_COLORS[0]
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.phase + sys.time * p.maxLife)
      ctx.fillStyle = rgba(c[0], c[1], c[2], p.alpha)
      ctx.beginPath()
      ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = rgba(90, 70, 30, p.alpha * 0.5)
      ctx.lineWidth = 0.6
      ctx.beginPath()
      ctx.moveTo(-p.size, 0)
      ctx.lineTo(p.size, 0)
      ctx.stroke()
      ctx.restore()
    }
  },
}

export const HANDLERS: Record<ParticleKind, Handler> = {
  motes,
  pollen,
  fireflies,
  heat,
  frost,
  stars,
  clouds,
  fog,
  drizzle: fallHandler('drizzle', false),
  rain: fallHandler('rain', true),
  downpour: fallHandler('downpour', true),
  sleet,
  snow: snowHandler(false),
  blizzard: snowHandler(true),
  hail,
  lightning,
  gusts,
  leaves,
}

// ---------- the system ----------

function createLayer(spec: ParticleSpec, sys: System, rng: Rng): Layer {
  const handler = HANDLERS[spec.kind]
  const count = handler.count
    ? handler.count(spec)
    : Math.round(spec.count * areaScale(sys.width, sys.height))
  const layer: Layer = {
    spec,
    particles: [],
    state: {
      nextAt:
        sys.time +
        range(rng, spec.kind === 'lightning' ? 2.5 : 4, spec.kind === 'lightning' ? 6 : 10),
      bolt: null,
      flash: 0,
      lastFlashAt: -Infinity,
      splashes: [],
      shooting: null,
    },
  }
  for (let i = 0; i < count; i++) {
    const p = blank()
    handler.spawn(p, sys, rng, true, spec)
    layer.particles.push(p)
  }
  return layer
}

export function createSystem(
  specs: ParticleSpec[],
  wind: Wind,
  width: number,
  height: number,
  rng: Rng,
): System {
  const sys: System = { width, height, time: 0, wind, layers: [] }
  sys.layers = specs.map((spec) => createLayer(spec, sys, rng))
  return sys
}

export function stepSystem(sys: System, rawDt: number, rng: Rng): void {
  const dt = clamp(rawDt, 0, MAX_STEP)
  sys.time += dt
  for (const layer of sys.layers) {
    const handler = HANDLERS[layer.spec.kind]
    handler.stepLayer?.(layer, dt, sys, rng)
    if (handler.step) for (const p of layer.particles) handler.step(p, dt, sys, rng, layer)
  }
}

export function drawSystem(ctx: Ctx, sys: System, style: ParticleStyle): void {
  ctx.clearRect(0, 0, sys.width, sys.height)
  for (const layer of sys.layers) {
    ctx.save()
    HANDLERS[layer.spec.kind].draw(ctx, layer, sys, style)
    ctx.restore()
  }
}
