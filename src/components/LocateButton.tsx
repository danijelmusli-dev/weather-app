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
  error: GeolocationErrorKind | null
  onClick: () => void
}

export function LocateButton({ status, error, onClick }: LocateButtonProps) {
  const locating = status === 'locating'
  const Icon = locating ? LoaderCircle : LocateFixed

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        disabled={locating}
        aria-busy={locating}
        aria-label={locating ? 'Finding your location…' : 'Use my current location'}
        title="Use my current location"
        className="glass-chip grid size-12 shrink-0 place-items-center rounded-2xl transition-colors hover:bg-white/10 disabled:cursor-progress"
      >
        <Icon aria-hidden className={`size-5 ${locating ? 'animate-spin' : ''}`} />
      </button>
      <p role="alert" className={error ? 'text-soft basis-full px-1 text-sm' : 'sr-only'}>
        {error ? MESSAGES[error] : ''}
      </p>
    </>
  )
}
