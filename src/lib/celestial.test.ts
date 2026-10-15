import { describe, expect, it } from 'vitest'
import { celestialPosition } from './celestial'

describe('celestialPosition', () => {
  const rise = '2026-10-14T07:00'
  const set = '2026-10-14T19:00'

  it('sun starts low on the left, peaks mid-way, and ends low on the right', () => {
    const morning = celestialPosition('2026-10-14T07:00', rise, set, true)
    const noon = celestialPosition('2026-10-14T13:00', rise, set, true)
    const evening = celestialPosition('2026-10-14T19:00', rise, set, true)
    expect(morning.left).toBeLessThan(noon.left)
    expect(noon.left).toBeLessThan(evening.left)
    expect(noon.top).toBeLessThan(morning.top)
    expect(noon.top).toBeLessThan(evening.top)
  })

  it('moon travels the night arc, including after midnight', () => {
    const evening = celestialPosition('2026-10-14T20:00', rise, set, false)
    const late = celestialPosition('2026-10-15T01:00', rise, set, false)
    const dawn = celestialPosition('2026-10-14T05:00', rise, set, false)
    expect(evening.left).toBeLessThan(late.left)
    expect(late.left).toBeLessThan(dawn.left)
  })

  it('falls back to a fixed spot when there are no real sun times (polar)', () => {
    const polar = celestialPosition(
      '2026-10-14T12:00',
      '2026-10-14T00:00',
      '2026-10-14T00:00',
      true,
    )
    expect(polar).toEqual(celestialPosition('2026-10-14T03:00', null, null, false))
  })

  it('always stays inside the viewport and below the top controls', () => {
    for (const hour of [0, 3, 6, 9, 12, 15, 18, 21, 23]) {
      const time = `2026-10-14T${String(hour).padStart(2, '0')}:00`
      for (const isDay of [true, false]) {
        const p = celestialPosition(time, rise, set, isDay)
        expect(p.left).toBeGreaterThanOrEqual(0)
        expect(p.left).toBeLessThanOrEqual(100)
        expect(p.top).toBeGreaterThanOrEqual(25)
        expect(p.top).toBeLessThanOrEqual(100)
      }
    }
  })
})
