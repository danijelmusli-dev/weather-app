import { useEffect, useState } from 'react'
import { INTRO, appTop, easeInOutCubic } from '../lib/intro'

export type IntroPhase = 'playing' | 'done'

/** Any of these means the visitor wants to take over: the intro steps aside at once. */
const TAKEOVER = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/**
 * Runs the intro timeline: waits for the clouds to part and the title to land, then scrolls the
 * page slowly down to the element with `targetId`. Any wheel, touch, click or key press ends it.
 */
export function useIntro(enabled: boolean, targetId: string): IntroPhase {
  const [phase, setPhase] = useState<IntroPhase>(enabled ? 'playing' : 'done')

  useEffect(() => {
    if (!enabled) return
    // A reload must not restore an old scroll position into the middle of the intro.
    const previous = history.scrollRestoration
    history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)

    let frame = 0
    let timer = 0
    const cleanup = () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
      for (const type of TAKEOVER) window.removeEventListener(type, takeOver)
    }
    function takeOver() {
      cleanup()
      setPhase('done')
    }

    timer = window.setTimeout(() => {
      const from = window.scrollY
      const to = appTop(targetId)
      const startedAt = performance.now()
      const tick = (now: number) => {
        const t = Math.min(1, (now - startedAt) / INTRO.scroll)
        window.scrollTo(0, from + (to - from) * easeInOutCubic(t))
        if (t < 1) frame = requestAnimationFrame(tick)
        else takeOver()
      }
      frame = requestAnimationFrame(tick)
    }, INTRO.scrollAt)

    for (const type of TAKEOVER) window.addEventListener(type, takeOver, { passive: true })
    return () => {
      cleanup()
      history.scrollRestoration = previous
    }
  }, [enabled, targetId])

  return phase
}
