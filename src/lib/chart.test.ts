import { describe, expect, it } from 'vitest'
import { areaPath, rangeBar, scaleToBox, smoothPath } from './chart'

describe('scaleToBox', () => {
  it('puts the highest value at the top pad and the lowest at the bottom pad', () => {
    expect(scaleToBox([10, 20, 15], 100, 10)).toEqual([90, 10, 50])
  })
  it('centres a flat series instead of dividing by zero', () => {
    expect(scaleToBox([7, 7, 7], 60, 8)).toEqual([30, 30, 30])
  })
  it('handles empty input and negative temperatures', () => {
    expect(scaleToBox([], 60, 8)).toEqual([])
    expect(scaleToBox([-10, 0], 100, 0)).toEqual([100, 0])
  })
})

describe('smoothPath', () => {
  const pts = [
    { x: 0, y: 50 },
    { x: 10, y: 10 },
    { x: 20, y: 40 },
  ]
  it('starts at the first point and ends exactly on the last', () => {
    const d = smoothPath(pts)
    expect(d.startsWith('M0 50C')).toBe(true)
    expect(d.endsWith('20 40')).toBe(true)
  })
  it('never overshoots the data: every y stays within the series range', () => {
    const ys = [...smoothPath(pts).matchAll(/-?\d+(?:\.\d+)? (-?\d+(?:\.\d+)?)/g)].map((m) =>
      Number(m[1]),
    )
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(10)
    expect(Math.max(...ys)).toBeLessThanOrEqual(50)
  })
  it('handles zero, one and two points', () => {
    expect(smoothPath([])).toBe('')
    expect(smoothPath([{ x: 1, y: 2 }])).toBe('M1 2')
    expect(smoothPath(pts.slice(0, 2))).toContain('C')
  })
})

describe('areaPath', () => {
  it('closes the curve down to the baseline', () => {
    const d = areaPath(
      [
        { x: 0, y: 10 },
        { x: 10, y: 20 },
      ],
      60,
    )
    expect(d.endsWith('L10 60L0 60Z')).toBe(true)
  })
  it('is empty for no points', () => {
    expect(areaPath([], 60)).toBe('')
  })
})

describe('rangeBar', () => {
  it('positions a day within the week range', () => {
    expect(rangeBar(5, 15, 0, 20)).toEqual({ left: 25, width: 50 })
  })
  it('gives a one-degree day a visible minimum width and keeps it inside the track', () => {
    const bar = rangeBar(19.5, 20, 0, 20)
    expect(bar.width).toBe(6)
    expect(bar.left + bar.width).toBeLessThanOrEqual(100)
  })
  it('fills the track when the whole week is one temperature', () => {
    expect(rangeBar(8, 8, 8, 8)).toEqual({ left: 0, width: 100 })
  })
})
