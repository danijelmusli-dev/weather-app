import type { CSSProperties } from 'react'
import type { IntroPhase } from '../hooks/useIntro'
import { INTRO } from '../lib/intro'

/** Fractal noise, cut to the soft blob it is applied to: the texture of mist. */
function FogFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <filter id="intro-fog" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.005 0.011"
          numOctaves="5"
          seed="7"
          result="noise"
        />
        <feColorMatrix
          in="noise"
          type="matrix"
          values="0 0 0 0 0.95  0 0 0 0 0.97  0 0 0 0 1  0 0 0 2.1 -0.42"
          result="mist"
        />
        <feComposite in="mist" in2="SourceGraphic" operator="in" result="shaped" />
        <feGaussianBlur in="shaped" stdDeviation="5" />
      </filter>
    </svg>
  )
}

interface IntroProps {
  phase: IntroPhase
}

/**
 * The opening scene: fog over the title parts to reveal it, and the title zooms in. Everything
 * but the title is decorative. The page then scrolls itself down to the app (see hooks/useIntro).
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
        <div className="intro-fog" aria-hidden>
          <FogFilter />
          {(['left', 'right'] as const).map((side) => (
            <div key={side} className={`intro-bank intro-bank-${side}`}>
              <div className="intro-bank-body" />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
