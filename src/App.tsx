import { useState } from 'react'
import { SearchBar } from './components/SearchBar'
import { UnitToggle } from './components/UnitToggle'
import { WeatherPanel } from './components/WeatherPanel'
import { usePersistentState } from './hooks/usePersistentState'
import type { Place } from './lib/schemas'
import { unitsSchema } from './lib/units'

export default function App() {
  const [place, setPlace] = useState<Place | null>(null)
  const [units, setUnits] = usePersistentState('units', unitsSchema, 'metric')

  return (
    <main className="min-h-screen bg-slate-900 p-4 text-white">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold">Weather</h1>
          <UnitToggle units={units} onChange={setUnits} />
        </div>
        <SearchBar onSelect={setPlace} />
        <WeatherPanel place={place} units={units} />
      </div>
    </main>
  )
}
