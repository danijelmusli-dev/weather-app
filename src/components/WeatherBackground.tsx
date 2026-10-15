import { planKey, type ParticlePlan } from '../lib/particles/specs'
import type { ParticleStyle } from '../lib/particles/types'
import { ParticleCanvas } from './ParticleCanvas'

interface WeatherBackgroundProps {
  plan: ParticlePlan
  style: ParticleStyle
}

/**
 * The living sky behind the interface: the palette gradient (painted by CSS from the palette
 * variables), the sun or moon glow, and the weather's own particles. Decorative only.
 */
export function WeatherBackground({ plan, style }: WeatherBackgroundProps) {
  return (
    <div className="sky-layers" aria-hidden>
      <div className="sky-glow" />
      {/* Keyed so a change of weather fades the new particles in instead of snapping. */}
      <ParticleCanvas key={planKey(plan)} plan={plan} style={style} />
    </div>
  )
}
