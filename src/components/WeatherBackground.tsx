import type { CSSProperties } from 'react'
import type { SkyLayer } from '../lib/sky'

// Deterministic scatter (golden-ratio sequence): evenly spread, never a visible lattice.
const frac = (n: number) => n - Math.floor(n)
const DROPS = Array.from({ length: 46 }, (_, i) => ({
  left: frac(i * 0.618034) * 100,
  length: 22 + frac(i * 0.37) * 26,
  duration: 0.75 + frac(i * 0.53) * 0.7,
  delay: -frac(i * 0.29) * 1.5,
  rest: frac(i * 0.41) * 90,
  opacity: 0.45 + frac(i * 0.71) * 0.55,
}))

const FLAKES = Array.from({ length: 56 }, (_, i) => ({
  left: frac(i * 0.754877) * 100,
  size: 2 + frac(i * 0.43) * 4,
  duration: 9 + frac(i * 0.61) * 9,
  delay: -frac(i * 0.37) * 18,
  sway: (frac(i * 0.83) - 0.5) * 60,
  rest: frac(i * 0.47) * 95,
  opacity: 0.45 + frac(i * 0.59) * 0.5,
}))

/**
 * The living sky behind the app. Purely decorative, CSS-only (same-origin, CSP-safe),
 * and every animation stops under prefers-reduced-motion (see index.css).
 */
export function WeatherBackground({ layers }: { layers: SkyLayer[] }) {
  return (
    <div className="sky-layers" aria-hidden>
      <div className="sky-glow" />
      {layers.includes('stars') && <div className="sky-stars" />}
      {layers.includes('clouds') && (
        <div className="absolute inset-0">
          <div className="sky-cloud" />
          <div className="sky-cloud" />
          <div className="sky-cloud" />
        </div>
      )}
      {layers.includes('fog') && (
        <div className="sky-fog">
          <i />
          <i />
        </div>
      )}
      {layers.includes('rain') && (
        <div className="sky-rain">
          {DROPS.map((drop, i) => (
            <i
              key={i}
              className="sky-drop"
              style={
                {
                  left: `${drop.left}%`,
                  opacity: drop.opacity,
                  '--len': `${drop.length}px`,
                  '--dur': `${drop.duration}s`,
                  '--delay': `${drop.delay}s`,
                  '--rest': `${drop.rest}%`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}
      {layers.includes('snow') && (
        <div className="sky-snow">
          {FLAKES.map((flake, i) => (
            <i
              key={i}
              className="sky-flake"
              style={
                {
                  left: `${flake.left}%`,
                  opacity: flake.opacity,
                  '--size': `${flake.size}px`,
                  '--dur': `${flake.duration}s`,
                  '--delay': `${flake.delay}s`,
                  '--sway': `${flake.sway}px`,
                  '--rest': `${flake.rest}%`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}
      {layers.includes('storm') && <div className="sky-storm" />}
    </div>
  )
}
