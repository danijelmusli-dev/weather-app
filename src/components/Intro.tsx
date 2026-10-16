import type { CSSProperties } from 'react'
import { INTRO } from '../lib/intro'

/**
 * The opening scene: the title zooms in over the sky, and the byline fades in beneath it. The
 * page then scrolls itself down to the app (see hooks/useIntro).
 */
export function Intro({ phase }: { phase: 'playing' | 'done' }) {
  const vars = {
    '--intro-hold': `${INTRO.hold}ms`,
    '--intro-zoom': `${INTRO.zoom}ms`,
  } as CSSProperties
  return (
    <section className="intro" data-phase={phase} style={vars}>
      <div className="intro-title-wrap">
        <h1 className="intro-title">Weather App</h1>
        <p className="intro-by">Built by Danijel Musli</p>
      </div>
    </section>
  )
}
