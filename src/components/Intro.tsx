import { useState, type CSSProperties } from 'react'
import type { IntroPhase } from '../hooks/useIntro'
import { INTRO } from '../lib/intro'

const FILTERS = 3
const LAYERS_PER_BANK = 3

const between = (min: number, max: number) => min + Math.random() * (max - min)
const pct = (n: number) => `${n.toFixed(1)}%`

interface FogLayer {
  filter: number
  style: CSSProperties
}

/** One layer of fog: blob positions, drift, turn and breathing, all drawn at random. */
function randomLayer(index: number): FogLayer {
  const sign = Math.random() < 0.5 ? -1 : 1
  const vars = {
    // Blobs lean toward the middle of the screen, where the title is.
    '--ax': pct(between(45, 70)),
    '--ay': pct(between(30, 62)),
    '--bx': pct(between(55, 85)),
    '--by': pct(between(38, 74)),
    '--cx': pct(between(40, 78)),
    '--cy': pct(between(18, 50)),
    '--dx': pct(sign * between(3, 9)),
    '--dy': pct(between(-4, 4)),
    '--rot': `${(sign * between(1, 5)).toFixed(1)}deg`,
    '--s0': between(0.94, 1),
    '--s1': between(1.04, 1.14),
    '--dur': `${between(5, 10).toFixed(1)}s`,
    '--delay': `${(-between(0, 8)).toFixed(1)}s`,
    '--o': between(0.38, 0.62),
  } as CSSProperties
  return { filter: index % FILTERS, style: vars }
}

interface FogPlan {
  seeds: number[]
  frequencies: [number, number][]
  banks: Record<'left' | 'right', FogLayer[]>
}

/** A fresh sky on every visit: no two openings look the same. */
function randomFog(): FogPlan {
  const layers = () => Array.from({ length: LAYERS_PER_BANK }, (_, i) => randomLayer(i))
  return {
    seeds: Array.from({ length: FILTERS }, () => Math.floor(between(1, 9000))),
    frequencies: Array.from({ length: FILTERS }, () => [
      between(0.004, 0.007),
      between(0.008, 0.014),
    ]),
    banks: { left: layers(), right: layers() },
  }
}

/** Fractal noise, cut to the soft blob it is applied to: the texture of mist. */
function FogFilters({ seeds, frequencies }: Pick<FogPlan, 'seeds' | 'frequencies'>) {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      {seeds.map((seed, i) => (
        <filter key={i} id={`intro-fog-${i}`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency={`${frequencies[i][0].toFixed(4)} ${frequencies[i][1].toFixed(4)}`}
            numOctaves="5"
            seed={seed}
            result="noise"
          />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="0 0 0 0 0.95  0 0 0 0 0.97  0 0 0 0 1  0 0 0 2.3 -0.4"
            result="mist"
          />
          <feComposite in="mist" in2="SourceGraphic" operator="in" result="shaped" />
          <feGaussianBlur in="shaped" stdDeviation="7" />
        </filter>
      ))}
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
  const [fog] = useState(randomFog)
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
          <FogFilters seeds={fog.seeds} frequencies={fog.frequencies} />
          {(['left', 'right'] as const).map((side) => (
            <div key={side} className={`intro-bank intro-bank-${side}`}>
              {fog.banks[side].map((layer, i) => (
                <div key={i} className="intro-layer" data-f={layer.filter} style={layer.style} />
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
