/**
 * The opening animation, as one timeline (milliseconds from page load):
 *
 *   0 .. hold      clouds cover the sky
 *   hold .. +split the clouds part to the sides, the title zooms in from behind them
 *   scrollAt       the page drifts down to the search bar, taking `scroll` to get there
 *
 * The CSS reads the same numbers (they are written to custom properties by <Intro/>), so the
 * clouds, the title and the scroll can never drift apart.
 */
export const INTRO = {
  hold: 900,
  split: 2800,
  zoom: 5200,
  scrollAt: 5600,
  scroll: 3600,
} as const

/** Plays only where motion is welcome and the browser can tell us so. */
export function introSupported(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Slow start, slow finish. */
export const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2

/** Scroll position of the app below the hero. */
export function appTop(id: string): number {
  const el = document.getElementById(id)
  return el ? Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY)) : 0
}
