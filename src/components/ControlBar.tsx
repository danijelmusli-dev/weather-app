import type { CSSProperties } from 'react'
import type { GeolocationStatus } from '../hooks/useGeolocation'
import type { Place } from '../lib/schemas'
import type { Units } from '../lib/units'
import { LocateButton } from './LocateButton'
import { SearchBar } from './SearchBar'
import { UnitToggle } from './UnitToggle'

interface ControlBarProps {
  /** Changing it remounts the search field (to reset its text) without replaying the bar. */
  searchKey: number
  onSelect: (place: Place) => void
  initialPlace: Place | null
  units: Units
  onUnitsChange: (units: Units) => void
  /** Hidden when the browser has no geolocation. */
  locate: { status: GeolocationStatus; onClick: () => void } | null
}

/** The long, thin glass bar: search, locate and units in one piece. */
export function ControlBar({
  searchKey,
  onSelect,
  initialPlace,
  units,
  onUnitsChange,
  locate,
}: ControlBarProps) {
  return (
    <div
      className="glass group pop relative z-30 flex h-16 items-center gap-1 rounded-full pr-2 pl-1 focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-[var(--ink)]"
      style={{ '--i': 0 } as CSSProperties}
    >
      <SearchBar key={searchKey} onSelect={onSelect} initialPlace={initialPlace} />
      {locate && <LocateButton status={locate.status} onClick={locate.onClick} />}
      <span
        aria-hidden
        className="mx-1 h-6 w-px bg-[color-mix(in_srgb,var(--ink)_22%,transparent)]"
      />
      <UnitToggle units={units} onChange={onUnitsChange} />
    </div>
  )
}
