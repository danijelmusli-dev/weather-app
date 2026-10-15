import { useEffect } from 'react'

const MAX_TILT_Y = 7 // degrees
const MAX_TILT_X = 5

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/**
 * The shared "feel" of every control, as one delegated listener set so no component has to
 * wire it up itself. Everything it writes is a CSS custom property or a short-lived
 * element, so it is CSP-safe.
 *
 *   .fx    buttons and chips: a ripple spreads from the exact point you press
 *   .tilt  tiles: lean toward the pointer, and a soft light follows it across the glass
 *
 * Does nothing at all under prefers-reduced-motion.
 */
export function useInteractionFx() {
  useEffect(() => {
    const pending = new Map<HTMLElement, number>()

    function onPointerDown(event: PointerEvent) {
      if (reducedMotion()) return
      const el = (event.target as Element | null)?.closest<HTMLElement>('.fx')
      if (!el || (el as HTMLButtonElement).disabled) return

      const rect = el.getBoundingClientRect()
      // A hovered control is scaled, so its on-screen box is not its layout box: convert back.
      const scaleX = rect.width && el.offsetWidth ? el.offsetWidth / rect.width : 1
      const scaleY = rect.height && el.offsetHeight ? el.offsetHeight / rect.height : 1
      const ripple = document.createElement('span')
      ripple.className = 'fx-ripple'
      ripple.setAttribute('aria-hidden', 'true')
      ripple.style.setProperty('--rx', `${(event.clientX - rect.left) * scaleX}px`)
      ripple.style.setProperty('--ry', `${(event.clientY - rect.top) * scaleY}px`)
      el.appendChild(ripple)
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true })
      window.setTimeout(() => ripple.remove(), 1000) // in case the animation never runs
    }

    function onPointerMove(event: PointerEvent) {
      if (reducedMotion()) return
      const el = (event.target as Element | null)?.closest<HTMLElement>('.tilt')
      if (!el) return
      const { clientX, clientY, pointerType } = event
      cancelAnimationFrame(pending.get(el) ?? 0)
      pending.set(
        el,
        requestAnimationFrame(() => {
          const rect = el.getBoundingClientRect()
          const px = (clientX - rect.left) / rect.width
          const py = (clientY - rect.top) / rect.height
          el.style.setProperty('--mx', `${clientX - rect.left}px`)
          el.style.setProperty('--my', `${clientY - rect.top}px`)
          if (pointerType !== 'touch') {
            el.style.setProperty('--ty', `${(px - 0.5) * 2 * MAX_TILT_Y}deg`)
            el.style.setProperty('--tx', `${-(py - 0.5) * 2 * MAX_TILT_X}deg`)
          }
          el.setAttribute('data-active', '')
        }),
      )
    }

    function onPointerOut(event: PointerEvent) {
      const el = (event.target as Element | null)?.closest<HTMLElement>('.tilt')
      if (!el) return
      const next = event.relatedTarget as Node | null
      if (next && el.contains(next)) return
      cancelAnimationFrame(pending.get(el) ?? 0)
      el.removeAttribute('data-active')
      el.style.removeProperty('--tx')
      el.style.removeProperty('--ty')
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('pointermove', onPointerMove)
    document.addEventListener('pointerout', onPointerOut)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointerout', onPointerOut)
      for (const frame of pending.values()) cancelAnimationFrame(frame)
    }
  }, [])
}
