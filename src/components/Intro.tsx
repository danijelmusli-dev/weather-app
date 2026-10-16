import { lazy, Suspense, type CSSProperties } from 'react'
import type { IntroPhase } from '../hooks/useIntro'
import { INTRO } from '../lib/intro'

// three.js is large: it is fetched only when the intro actually plays.
const IntroSky = lazy(() => import('./IntroSky'))

interface IntroProps {
  phase: IntroPhase
}

/**
 * The opening scene: a real sky of drifting clouds thins out to reveal the title, which zooms in.
 * Everything but the title is decorative. The page then scrolls itself down to the app
 * (see hooks/useIntro).
 */
export function Intro({ phase }: IntroProps) {
  const vars = {
    '--intro-hold': `${INTRO.hold}ms`,
    '--intro-split': `${INTRO.split}ms`,
    '--intro-zoom': `${INTRO.zoom}ms`,
  } as CSSProperties
  return (
    <section className="intro" data-phase={phase} style={vars}>
      <Suspense fallback={null}>
        <IntroSky active={phase === 'playing'} />
      </Suspense>
      <div className="intro-title-wrap">
        <h1 className="intro-title">Weather App</h1>
        <p className="intro-by">Built by Danijel Musli</p>
      </div>
    </section>
  )
}
