import { useState } from 'react'
import { LocateButton } from './components/LocateButton'
import { RecentSearches } from './components/RecentSearches'
import { SearchBar } from './components/SearchBar'
import { UnitToggle } from './components/UnitToggle'
import { WeatherPanel } from './components/WeatherPanel'
import { useGeolocation } from './hooks/useGeolocation'
import { usePersistentState } from './hooks/usePersistentState'
import { useRecentPlaces } from './hooks/useRecentPlaces'
import { placeTarget, type WeatherTarget } from './lib/place'
import type { Place } from './lib/schemas'
import { unitsSchema } from './lib/units'

type Selection =
  { kind: 'place'; place: Place } | { kind: 'location'; latitude: number; longitude: number }

function toTarget(selection: Selection | null): WeatherTarget | null {
  if (!selection) return null
  if (selection.kind === 'place') return placeTarget(selection.place)
  return {
    label: 'Current location',
    latitude: selection.latitude,
    longitude: selection.longitude,
  }
}

export default function App() {
  const [selection, setSelection] = useState<Selection | null>(null)
  const [searchKey, setSearchKey] = useState(0)
  const [units, setUnits] = usePersistentState('units', unitsSchema, 'metric')
  const { recents, add, clear } = useRecentPlaces()
  const geolocation = useGeolocation()

  function selectPlace(place: Place) {
    geolocation.cancel() // a slow location fix must not overwrite an explicit choice
    setSelection({ kind: 'place', place })
    add(place)
  }

  function selectRecent(place: Place) {
    selectPlace(place)
    setSearchKey((k) => k + 1) // remount the search bar so its text matches the card
  }

  async function findMyLocation() {
    const coords = await geolocation.locate()
    if (!coords) return
    // Deliberately not added to recents: a position is never stored.
    setSelection({ kind: 'location', ...coords })
    setSearchKey((k) => k + 1) // empties the search box
  }

  return (
    <main className="min-h-screen bg-slate-900 p-4 text-white">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold">Weather</h1>
          <UnitToggle units={units} onChange={setUnits} />
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1">
            <SearchBar
              key={searchKey}
              onSelect={selectPlace}
              initialPlace={selection?.kind === 'place' ? selection.place : null}
            />
          </div>
          {geolocation.supported && (
            <LocateButton
              status={geolocation.status}
              error={geolocation.error}
              onClick={findMyLocation}
            />
          )}
        </div>
        <RecentSearches places={recents} onSelect={selectRecent} onClear={clear} />
        <WeatherPanel target={toTarget(selection)} units={units} />
        <footer className="pt-2 text-center text-xs opacity-70">
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline focus-visible:outline-2 focus-visible:outline-white"
          >
            Weather data by Open-Meteo.com
          </a>
        </footer>
      </div>
    </main>
  )
}
