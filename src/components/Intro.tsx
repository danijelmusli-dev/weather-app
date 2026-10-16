import type { CSSProperties } from 'react'
import type { IntroPhase } from '../hooks/useIntro'
import { INTRO } from '../lib/intro'

/** Where each cloud sits inside its bank (% of the bank), and how wide it is. */
const CLOUDS = [
  { x: 14, y: 12, w: 70 },
  { x: 42, y: 8, w: 64 },
  { x: 70, y: 20, w: 72 },
  { x: 20, y: 38, w: 78 },
  { x: 52, y: 46, w: 70 },
  { x: 8, y: 62, w: 66 },
  { x: 36, y: 74, w: 80 },
  { x: 66, y: 72, w: 68 },
  { x: 18, y: 92, w: 72 },
  { x: 50, y: 96, w: 70 },
] as const

function Bank({ side }: { side: 'left' | 'right' }) {
  return (
    <div className={`intro-bank intro-bank-${side}`}>
      {CLOUDS.map((c, i) => (
        <span
          key={i}
          className="intro-cloud"
          style={
            { '--x': `${c.x}%`, '--y': `${c.y}%`, '--w': `${c.w}%`, '--i': i } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

interface IntroProps {
  phase: IntroPhase
}

/**
 * The opening scene: clouds part to reveal the title, which zooms in. Everything but the title
 * is decorative. The page then scrolls itself down to the app (see hooks/useIntro).
 */
export function Intro({ phase }: IntroProps) {
  const vars = {
    '--intro-hold': `${INTRO.hold}ms`,
    '--intro-split': `${INTRO.split}ms`,
    '--intro-zoom': `${INTRO.zoom}ms`,
  } as CSSProperties
  return (
    <section className="intro" data-phase={phase} style={vars}>
      <div className="intro-title-wrap">
        <h1 className="intro-title">Weather App</h1>
        <p className="intro-by">Built by Danijel Musli</p>
      </div>
      {phase === 'playing' && (
        <div className="intro-clouds" aria-hidden>
          <Bank side="left" />
          <Bank side="right" />
        </div>
      )}
    </section>
  )
}
