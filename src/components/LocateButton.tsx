import { LoaderCircle, LocateFixed } from 'lucide-react'
import type { GeolocationErrorKind, GeolocationStatus } from '../hooks/useGeolocation'

const MESSAGES: Record<GeolocationErrorKind, string> = {
  unsupported: 'Your browser does not support location lookup.',
  denied: 'Location access was blocked. You can still search for a place.',
  unavailable: 'Your location could not be determined.',
  timeout: 'Finding your location took too long. Try again.',
}

interface LocateButtonProps {
  status: GeolocationStatus
  onClick: () => void
}

/** The round "use my location" button. A ring pulses around it while it works. */
export function LocateButton({ status, onClick }: LocateButtonProps) {
  const locating = status === 'locating'
  const Icon = locating ? LoaderCircle : LocateFixed

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={locating}
      aria-busy={locating}
      aria-label={locating ? 'Finding your location…' : 'Use my current location'}
      title="Use my current location"
      className={`fx grid size-11 shrink-0 place-items-center rounded-full ${locating ? 'pulse-ring' : ''}`}
    >
      <Icon aria-hidden className={`size-5 ${locating ? 'animate-spin' : 'icon-locate'}`} />
    </button>
  )
}

/** Live region for location problems. It always exists, so a screen reader announces changes in it. */
export function LocationNotice({ error }: { error: GeolocationErrorKind | null }) {
  return (
    <p
      role="alert"
      className={
        error ? 'glass glass-dense rise-in text-soft rounded-full px-5 py-2.5 text-sm' : 'sr-only'
      }
    >
      {error ? MESSAGES[error] : ''}
    </p>
  )
}
