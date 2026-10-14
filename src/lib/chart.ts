export interface Point {
  x: number
  y: number
}

/** Maps values to y positions in a box: the highest value sits at `pad`, the lowest at `height - pad`. */
export function scaleToBox(values: number[], height: number, pad: number): number[] {
  if (values.length === 0) return []
  const min = Math.min(...values)
  const max = Math.max(...values)
  if (max === min) return values.map(() => height / 2)
  const usable = height - pad * 2
  return values.map((v) => pad + (1 - (v - min) / (max - min)) * usable)
}

const round = (n: number) => Math.round(n * 100) / 100

/**
 * Smooth line through the points (Catmull-Rom converted to cubic Béziers). Control points
 * are clamped between their neighbours' heights so the curve never overshoots a real value.
 */
export function smoothPath(points: Point[]): string {
  if (points.length === 0) return ''
  const [first, ...rest] = points
  let d = `M${round(first.x)} ${round(first.y)}`
  for (let i = 0; i < rest.length; i++) {
    const p0 = points[Math.max(i - 1, 0)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(i + 2, points.length - 1)]
    const lo = Math.min(p1.y, p2.y)
    const hi = Math.max(p1.y, p2.y)
    const clamp = (y: number) => Math.min(hi, Math.max(lo, y))
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: clamp(p1.y + (p2.y - p0.y) / 6) }
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: clamp(p2.y - (p3.y - p1.y) / 6) }
    d += `C${round(c1.x)} ${round(c1.y)} ${round(c2.x)} ${round(c2.y)} ${round(p2.x)} ${round(p2.y)}`
  }
  return d
}

/** The same curve closed down to the baseline, for a soft fill underneath. */
export function areaPath(points: Point[], baseline: number): string {
  if (points.length === 0) return ''
  const last = points[points.length - 1]
  return `${smoothPath(points)}L${round(last.x)} ${baseline}L${round(points[0].x)} ${baseline}Z`
}

/** Position of a min-max bar within the week's overall range, as percentages. */
export function rangeBar(
  min: number,
  max: number,
  weekMin: number,
  weekMax: number,
): { left: number; width: number } {
  const span = weekMax - weekMin
  if (span <= 0) return { left: 0, width: 100 }
  const left = ((min - weekMin) / span) * 100
  const width = Math.max(((max - min) / span) * 100, 6) // a narrow day still shows a visible bar
  return { left: Math.min(left, 100 - width), width }
}
