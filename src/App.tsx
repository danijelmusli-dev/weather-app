import { useState } from 'react'
import { SearchBar } from './components/SearchBar'
import { WeatherPanel } from './components/WeatherPanel'
import type { Place } from './lib/schemas'

export default function App() {
  const [place, setPlace] = useState<Place | null>(null)

  return (
    <main className="min-h-screen bg-slate-900 p-4 text-white">
      <div className="mx-auto w-full max-w-md space-y-6">
        <h1 className="text-3xl font-semibold">Weather</h1>
        <SearchBar onSelect={setPlace} />
        <WeatherPanel place={place} />
      </div>
    </main>
  )
}
