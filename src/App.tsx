import { CloudSun } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import { LocateButton } from './components/LocateButton'
import { RecentSearches } from './components/RecentSearches'
import { SearchBar } from './components/SearchBar'
import { UnitToggle } from './components/UnitToggle'
import { WeatherBackground } from './components/WeatherBackground'
import { WeatherPanel } from './components/WeatherPanel'
import { useGeolocation } from './hooks/useGeolocation'
import { usePersistentState } from './hooks/usePersistentState'
import { useRecentPlaces } from './hooks/useRecentPlaces'
import { useWeather } from './hooks/useWeather'
import { placeTarget, type WeatherTarget } from './lib/place'
import type { Forecast, Place } from './lib/schemas'
import { celestialPosition, SKIES, skyFor, skyVars, type SkyKey } from './lib/sky'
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
  const target = toTarget(selection)
  const weather = useWeather(target)

  // Keep showing the last sky while the next place loads, instead of flashing back to idle.
  const [shown, setShown] = useState<Forecast | null>(null)
  if (weather.forecast && weather.forecast !== shown) setShown(weather.forecast)

  const skyKey: SkyKey = shown ? skyFor(shown.current.weatherCode, shown.current.isDay) : 'idle'
  const glow = shown
    ? celestialPosition(
        shown.current.time,
        shown.daily[0].sunrise,
        shown.daily[0].sunset,
        shown.current.isDay,
      )
    : undefined

  // Let the browser chrome (mobile address bar) follow the sky.
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', SKIES[skyKey].top)
  }, [skyKey])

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
    <main
      data-sky={skyKey}
      style={skyVars(skyKey, glow) as CSSProperties}
      className="sky relative isolate min-h-dvh overflow-x-clip"
    >
      <WeatherBackground layers={SKIES[skyKey].layers} />

      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-10">
        <header className="flex items-center justify-between gap-4">
          <h1 className="font-display flex items-center gap-2.5 text-2xl font-semibold tracking-tight">
            <CloudSun aria-hidden className="size-7" strokeWidth={1.5} />
            Weather
          </h1>
          <UnitToggle units={units} onChange={setUnits} />
        </header>

        <div className="space-y-3">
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
        </div>

        <WeatherPanel target={target} units={units} weather={weather} />

        <footer className="flex justify-center pt-1">
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="glass-chip rounded-full px-4 py-2 text-xs font-medium underline-offset-4 hover:underline"
          >
            Weather data by Open-Meteo.com
          </a>
        </footer>
      </div>
    </main>
  )
}
