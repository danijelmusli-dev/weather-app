import { LocateFixed, LoaderCircle } from 'lucide-react'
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
        className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/20 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-60"
      >
        <Icon aria-hidden className={`size-5 ${locating ? 'animate-spin' : ''}`} />
      </button>
      <p role="alert" className={error ? 'basis-full px-1 text-sm opacity-90' : 'sr-only'}>
        {error ? MESSAGES[error] : ''}
      </p>
    </>
  )
}
