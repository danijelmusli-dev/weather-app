import { useState } from 'react'
import { SearchBar } from './components/SearchBar'
import { placeLabel } from './lib/place'
import type { Place } from './lib/schemas'

export default function App() {
  const [place, setPlace] = useState<Place | null>(null)

  return (
    <main className="grid min-h-screen place-items-center bg-slate-900 p-4 text-white">
      <div className="w-full max-w-md space-y-6">
        <h1 className="text-3xl font-semibold">Weather</h1>
        <SearchBar onSelect={setPlace} />
        {place && <p aria-live="polite">Selected: {placeLabel(place)}</p>}
      </div>
    </main>
  )
}
