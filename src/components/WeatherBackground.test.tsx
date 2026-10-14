import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { SkyLayer } from '../lib/sky'
import { WeatherBackground } from './WeatherBackground'

function layersFor(layers: SkyLayer[]) {
  const { container } = render(<WeatherBackground layers={layers} />)
  return container
}

describe('WeatherBackground', () => {
  it('is decorative: hidden from assistive technology', () => {
    const root = layersFor([]).firstElementChild
    expect(root).toHaveAttribute('aria-hidden', 'true')
  })

  it('always renders the sun/moon glow and nothing else for a clear day', () => {
    const c = layersFor([])
    expect(c.querySelector('.sky-glow')).not.toBeNull()
    for (const cls of ['sky-stars', 'sky-cloud', 'sky-rain', 'sky-snow', 'sky-fog', 'sky-storm']) {
      expect(c.querySelector(`.${cls}`), cls).toBeNull()
    }
  })

  it.each([
    ['stars', '.sky-stars', 1],
    ['clouds', '.sky-cloud', 3],
    ['fog', '.sky-fog i', 2],
    ['rain', '.sky-drop', 46],
    ['snow', '.sky-flake', 56],
    ['storm', '.sky-storm', 1],
  ] as const)('renders the %s layer', (layer, selector, count) => {
    expect(layersFor([layer]).querySelectorAll(selector)).toHaveLength(count)
  })

  it('places every raindrop and flake inside the viewport, each with its own timing', () => {
    const c = layersFor(['rain', 'snow'])
    for (const drop of c.querySelectorAll<HTMLElement>('.sky-drop, .sky-flake')) {
      const left = parseFloat(drop.style.left)
      expect(left).toBeGreaterThanOrEqual(0)
      expect(left).toBeLessThanOrEqual(100)
      expect(drop.style.getPropertyValue('--dur')).toMatch(/s$/)
    }
    const durations = new Set(
      [...c.querySelectorAll<HTMLElement>('.sky-drop')].map((d) =>
        d.style.getPropertyValue('--dur'),
      ),
    )
    expect(durations.size).toBeGreaterThan(10) // not a uniform, lattice-like rain
  })
})
