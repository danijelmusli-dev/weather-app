import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { planKey, type ParticlePlan } from '../lib/particles/specs'
import type { ParticleStyle } from '../lib/particles/types'
import { ParticleCanvas } from './ParticleCanvas'
import { WeatherBackground } from './WeatherBackground'

const style: ParticleStyle = { night: false, accent: '#ffd54a', cloud: [220, 230, 240] }
const rain: ParticlePlan = { specs: [{ kind: 'rain', count: 40 }], wind: { dir: 1, strength: 0.2 } }
const snow: ParticlePlan = { specs: [{ kind: 'snow', count: 40 }], wind: { dir: 1, strength: 0.2 } }

let clearRect: ReturnType<typeof vi.fn>
let frames: Map<number, FrameRequestCallback>
let nextFrame: number

function fakeContext() {
  clearRect = vi.fn()
  const gradient = { addColorStop: () => {} }
  return new Proxy(
    { clearRect },
    {
      get(target, prop: string) {
        if (prop in target) return (target as Record<string, unknown>)[prop]
        if (prop === 'createRadialGradient' || prop === 'createLinearGradient')
          return () => gradient
        return () => {}
      },
      set: () => true,
    },
  ) as unknown as CanvasRenderingContext2D
}

function runFrame(time: number) {
  const pending = [...frames.entries()]
  frames.clear()
  for (const [, cb] of pending) cb(time)
}

function stubMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: reduce,
    addEventListener() {},
    removeEventListener() {},
  }))
}

beforeEach(() => {
  frames = new Map()
  nextFrame = 1
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frames.set(nextFrame, cb)
    return nextFrame++
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => fakeContext())
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
})
afterEach(() => vi.unstubAllGlobals())

describe('planKey', () => {
  it('is stable for the same weather and different for a different one', () => {
    expect(planKey(rain)).toBe(planKey({ ...rain }))
    expect(planKey(rain)).not.toBe(planKey(snow))
    expect(planKey(rain)).not.toBe(planKey({ ...rain, wind: { dir: -1, strength: 0.9 } }))
  })
})

describe('ParticleCanvas', () => {
  it('animates: every frame clears and redraws, and schedules the next', () => {
    stubMotion(false)
    render(<ParticleCanvas plan={rain} style={style} />)
    expect(frames.size).toBe(1)
    const initial = clearRect.mock.calls.length
    runFrame(16)
    runFrame(32)
    runFrame(48)
    expect(clearRect.mock.calls.length).toBe(initial + 3)
    expect(frames.size).toBe(1) // always exactly one frame queued, never a pile-up
  })

  it('under reduced motion paints one still frame and never starts the loop', () => {
    stubMotion(true)
    render(<ParticleCanvas plan={rain} style={style} />)
    expect(frames.size).toBe(0)
    expect(clearRect).toHaveBeenCalled()
  })

  it('does not run in a hidden tab, and resumes when it becomes visible', () => {
    stubMotion(false)
    render(<ParticleCanvas plan={rain} style={style} />)
    expect(frames.size).toBe(1)

    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(frames.size).toBe(0)

    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(frames.size).toBe(1)
  })

  it('stops its loop when it unmounts', () => {
    stubMotion(false)
    const { unmount } = render(<ParticleCanvas plan={rain} style={style} />)
    expect(frames.size).toBe(1)
    unmount()
    expect(frames.size).toBe(0)
  })

  it('does not crash when the browser gives it no canvas context', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => null)
    expect(() => render(<ParticleCanvas plan={rain} style={style} />)).not.toThrow()
    expect(frames.size).toBe(0)
  })

  it('restarts only when the weather really changes', () => {
    stubMotion(false)
    const { rerender } = render(<ParticleCanvas plan={rain} style={style} />)
    const contexts = vi.mocked(HTMLCanvasElement.prototype.getContext).mock.calls.length
    rerender(<ParticleCanvas plan={{ ...rain }} style={{ ...style }} />) // same plan, new object
    expect(vi.mocked(HTMLCanvasElement.prototype.getContext).mock.calls.length).toBe(contexts)
    rerender(<ParticleCanvas plan={snow} style={style} />)
    expect(frames.size).toBe(1)
  })
})

describe('WeatherBackground', () => {
  it('is decorative: hidden from assistive technology', () => {
    stubMotion(false)
    const { container } = render(<WeatherBackground plan={rain} style={style} />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('.sky-glow')).not.toBeNull()
    expect(container.querySelector('canvas.sky-canvas')).not.toBeNull()
  })

  it('swaps in a fresh canvas (fading in) when the weather changes', () => {
    stubMotion(false)
    const { container, rerender } = render(<WeatherBackground plan={rain} style={style} />)
    const before = container.querySelector('canvas')
    rerender(<WeatherBackground plan={snow} style={style} />)
    expect(container.querySelector('canvas')).not.toBe(before)
    expect(container.querySelector('canvas')).toHaveClass('pop')
  })
})
