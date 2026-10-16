import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Intro } from './components/Intro'
import { ControlBar } from './components/ControlBar'
import { CurrentTile } from './components/CurrentTile'
import { DaySkeleton, DayTiles } from './components/DayTiles'
import { HourlySkeleton, HourlyTile } from './components/HourlyTile'
import { LocationNotice } from './components/LocateButton'
import { RecentSearches } from './components/RecentSearches'
import { WeatherBackground } from './components/WeatherBackground'
import { useGeolocation } from './hooks/useGeolocation'
import { useInteractionFx } from './hooks/useInteractionFx'
import { useIntro } from './hooks/useIntro'
import { usePersistentState } from './hooks/usePersistentState'
import { useRecentPlaces } from './hooks/useRecentPlaces'
import { useWeather } from './hooks/useWeather'
import { celestialPosition } from './lib/celestial'
import { GithubMark } from './components/GithubMark'
import { hexToRgb, mix, type RGB } from './lib/color'
import { introSupported } from './lib/intro'
import { buildPalette, paletteVars } from './lib/palette'
import { particlesFor } from './lib/particles/specs'
import type { ParticleStyle } from './lib/particles/types'
import { placeTarget, type WeatherTarget } from './lib/place'
import type { Forecast, Place } from './lib/schemas'
import { unitsSchema } from './lib/units'
import { classifyWeather, type WeatherCase } from './lib/weatherCase'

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

/** Before any place is chosen: a pleasant, calm, sunny day. */
const IDLE_CASE: WeatherCase = classifyWeather({
  code: 1,
  isDay: true,
  temperature: 20,
  humidity: 55,
  windSpeed: 6,
  windDirection: 270,
})

function caseFor(forecast: Forecast | null): WeatherCase {
  if (!forecast) return IDLE_CASE
  const { current } = forecast
  return classifyWeather({
    code: current.weatherCode,
    isDay: current.isDay,
    temperature: current.temperature,
    windSpeed: current.windSpeed,
    windDirection: current.windDirection,
    humidity: current.humidity,
    cloudCover: current.cloudCover,
  })
}

const WHITE: RGB = [255, 255, 255]

export default function App() {
  const [selection, setSelection] = useState<Selection | null>(null)
  const [searchKey, setSearchKey] = useState(0)
  const [units, setUnits] = usePersistentState('units', unitsSchema, 'metric')
  const { recents, add, clear } = useRecentPlaces()
  const geolocation = useGeolocation()
  const target = toTarget(selection)
  const weather = useWeather(target)
  useInteractionFx()
  const [playIntro] = useState(introSupported)
  const introPhase = useIntro(playIntro, 'app')

  // Keep showing the last sky while the next place loads, instead of flashing back to idle.
  const [shown, setShown] = useState<Forecast | null>(null)
  if (weather.forecast && weather.forecast !== shown) setShown(weather.forecast)

  const weatherCase = useMemo(() => caseFor(shown), [shown])
  const palette = useMemo(() => buildPalette(weatherCase), [weatherCase])
  const plan = useMemo(() => particlesFor(weatherCase), [weatherCase])
  const particleStyle = useMemo<ParticleStyle>(() => {
    const night = weatherCase.daylight === 'night'
    const cloud = mix(hexToRgb(palette.bottom), WHITE, night ? 0.25 : 0.6).map(Math.round)
    return { night, accent: palette.accent, cloud: cloud as [number, number, number] }
  }, [weatherCase, palette])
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
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', palette.top)
  }, [palette.top])

  function selectPlace(place: Place) {
    geolocation.cancel() // a slow location fix must not overwrite an explicit choice
    setSelection({ kind: 'place', place })
    add(place)
  }

  function selectRecent(place: Place) {
    selectPlace(place)
    setSearchKey((k) => k + 1) // remount the search bar so its text matches the tile
  }

  async function findMyLocation() {
    const coords = await geolocation.locate()
    if (!coords) return
    // Deliberately not added to recents: a position is never stored.
    setSelection({ kind: 'location', ...coords })
    setSearchKey((k) => k + 1) // empties the search box
  }

  const forecast = weather.status === 'success' ? weather.forecast : null
  const loading = target !== null && weather.status === 'loading'

  return (
    <main
      data-sky={palette.key}
      style={paletteVars(palette, glow) as CSSProperties}
      className="sky relative isolate min-h-dvh overflow-x-clip"
    >
      <WeatherBackground plan={plan} style={particleStyle} />

      {playIntro ? <Intro phase={introPhase} /> : <h1 className="sr-only">Weather App</h1>}

      <div
        id="app"
        className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col px-4 py-5 sm:px-6 lg:py-9"
      >
        {/* Placement follows the sketch: the big tile top-left, the bar top-right, the wide hourly box
            under it, five tall tiles along the bottom. */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:gap-5">
          <div className="space-y-3 lg:col-span-8 lg:col-start-5 lg:row-start-1">
            <ControlBar
              searchKey={searchKey}
              onSelect={selectPlace}
              initialPlace={selection?.kind === 'place' ? selection.place : null}
              units={units}
              onUnitsChange={setUnits}
              locate={
                geolocation.supported
                  ? { status: geolocation.status, onClick: findMyLocation }
                  : null
              }
            />
            <LocationNotice error={geolocation.error} />
            <RecentSearches places={recents} onSelect={selectRecent} onClear={clear} />
          </div>

          <CurrentTile
            target={target}
            units={units}
            weather={weather}
            className="lg:col-span-4 lg:col-start-1 lg:row-span-2 lg:row-start-1"
          />

          {forecast && (
            <>
              <HourlyTile
                hours={forecast.hourly}
                units={units}
                className="lg:col-span-8 lg:col-start-5 lg:row-start-2"
              />
              <DayTiles
                days={forecast.daily}
                units={units}
                className="lg:col-span-12 lg:row-start-3"
              />
            </>
          )}
          {loading && (
            <>
              <HourlySkeleton className="lg:col-span-8 lg:col-start-5 lg:row-start-2" />
              <DaySkeleton className="lg:col-span-12 lg:row-start-3" />
            </>
          )}
        </div>

        <footer className="mt-auto flex items-center justify-center gap-3 pt-8">
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="glass fx rounded-full px-5 py-2.5 text-xs font-medium"
          >
            Weather data by Open-Meteo.com
          </a>
          <a
            href="https://github.com/danijelmusli-dev"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Danijel Musli on GitHub"
            className="glass fx grid size-10 place-items-center rounded-full"
          >
            <GithubMark className="size-5" />
          </a>
        </footer>
      </div>
    </main>
  )
}
