import { useState } from 'react'
import { RecentSearches } from './components/RecentSearches'
import { SearchBar } from './components/SearchBar'
import { UnitToggle } from './components/UnitToggle'
import { WeatherPanel } from './components/WeatherPanel'
import { usePersistentState } from './hooks/usePersistentState'
import { useRecentPlaces } from './hooks/useRecentPlaces'
import type { Place } from './lib/schemas'
import { unitsSchema } from './lib/units'

export default function App() {
  const [place, setPlace] = useState<Place | null>(null)
  const [searchKey, setSearchKey] = useState(0)
  const [units, setUnits] = usePersistentState('units', unitsSchema, 'metric')
  const { recents, add, clear } = useRecentPlaces()

  function selectPlace(next: Place) {
    setPlace(next)
    add(next)
  }

  function selectRecent(next: Place) {
    selectPlace(next)
    setSearchKey((k) => k + 1) // remount the search bar so its text matches the card
  }

  return (
    <main className="min-h-screen bg-slate-900 p-4 text-white">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold">Weather</h1>
          <UnitToggle units={units} onChange={setUnits} />
        </div>
        <SearchBar key={searchKey} onSelect={selectPlace} initialPlace={place} />
        <RecentSearches places={recents} onSelect={selectRecent} onClear={clear} />
        <WeatherPanel place={place} units={units} />
      </div>
    </main>
  )
}
