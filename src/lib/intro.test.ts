import { afterEach, describe, expect, it, vi } from 'vitest'
import { appTop, easeInOutCubic, INTRO, introSupported } from './intro'

afterEach(() => vi.unstubAllGlobals())

describe('intro timeline', () => {
  it('scrolls only after the clouds have parted and the title has landed', () => {
    expect(INTRO.scrollAt).toBeGreaterThan(INTRO.hold + INTRO.split)
    expect(INTRO.scrollAt).toBeGreaterThan(INTRO.hold + INTRO.zoom - 1000)
  })

  it('eases slowly in and out, never backwards', () => {
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(1)).toBe(1)
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5)
    expect(easeInOutCubic(0.1)).toBeLessThan(0.1)
    expect(easeInOutCubic(0.9)).toBeGreaterThan(0.9)
    let last = 0
    for (let t = 0; t <= 1; t += 0.05) {
      const v = easeInOutCubic(t)
      expect(v).toBeGreaterThanOrEqual(last)
      last = v
    }
  })
})

describe('introSupported', () => {
  it('is off where the browser cannot say whether motion is welcome', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(introSupported()).toBe(false)
  })
  it('is off for people who asked for reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(introSupported()).toBe(false)
  })
  it('is on otherwise', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    expect(introSupported()).toBe(true)
  })
})

describe('appTop', () => {
  it('is the page position of the element, or 0 when it is missing', () => {
    expect(appTop('nope')).toBe(0)
    const el = document.createElement('div')
    el.id = 'target'
    el.getBoundingClientRect = () => ({ top: 640.4 }) as DOMRect
    document.body.append(el)
    expect(appTop('target')).toBe(640)
    el.remove()
  })
})
