import { useEffect, useRef } from 'react'
import { createSystem, drawSystem, stepSystem } from '../lib/particles/engine'
import { mulberry32 } from '../lib/particles/rng'
import type { ParticleStyle } from '../lib/particles/types'
import { planKey, type ParticlePlan } from '../lib/particles/specs'

interface ParticleCanvasProps {
  plan: ParticlePlan
  style: ParticleStyle
}

/**
 * Draws the weather's particles on one canvas behind the interface. It only runs while the
 * tab is visible, follows the window size, and under prefers-reduced-motion it paints a
 * single still frame instead of animating.
 */
export function ParticleCanvas({ plan, style }: ParticleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const styleRef = useRef(style)
  const key = planKey(plan)

  useEffect(() => {
    styleRef.current = style
  }, [style])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const rng = mulberry32(20261014)
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let system = createSystem(plan.specs, plan.wind, 1, 1, rng)
    let frame = 0
    let last = 0

    const size = () => {
      const width = Math.max(1, canvas.clientWidth)
      const height = Math.max(1, canvas.clientHeight)
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      system = createSystem(plan.specs, plan.wind, width, height, rng)
    }

    const paint = () => drawSystem(ctx, system, styleRef.current)

    const tick = (now: number) => {
      const dt = last ? (now - last) / 1000 : 0
      last = now
      stepSystem(system, dt, rng)
      paint()
      frame = requestAnimationFrame(tick)
    }

    const stop = () => {
      cancelAnimationFrame(frame)
      frame = 0
      last = 0
    }

    const start = () => {
      stop()
      if (motion?.matches) {
        // Reduced motion: one still frame, spread out a little so it reads as the weather.
        stepSystem(system, 0.05, rng)
        paint()
      } else if (!document.hidden) {
        frame = requestAnimationFrame(tick)
      }
    }

    size()
    start()

    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            size()
            start()
          })
    observer?.observe(canvas)
    const onVisibility = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVisibility)
    motion?.addEventListener?.('change', start)

    return () => {
      stop()
      observer?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      motion?.removeEventListener?.('change', start)
    }
    // The plan is identified by its key; `plan` itself changes identity every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return (
    <canvas
      ref={canvasRef}
      className="sky-canvas pop"
      style={{ '--i': 0 } as React.CSSProperties}
    />
  )
}
