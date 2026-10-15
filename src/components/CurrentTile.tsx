import { CloudOff, CloudSun } from 'lucide-react'
import type { CSSProperties } from 'react'
import type { ApiError } from '../api/http'
import type { WeatherResult } from '../hooks/useWeather'
import { compassPoint, formatTemp } from '../lib/format'
import type { WeatherTarget } from '../lib/place'
import { formatClock, formatDayMonth } from '../lib/time'
import type { Units } from '../lib/units'
import { weatherInfo } from '../lib/weatherCodes'

function errorMessage(error: ApiError | null): string {
  switch (error?.kind) {
    case 'rate-limit':
      return 'Too many requests right now. Please wait a moment and try again.'
    case 'timeout':
      return 'The weather service took too long to respond.'
    case 'network':
      return 'Could not reach the weather service. Check your connection.'
    default:
      return 'Could not load the weather for this place.'
  }
}

interface CurrentTileProps {
  target: WeatherTarget | null
  units: Units
  weather: WeatherResult
  className?: string
}

const tile = 'glass tilt pop flex flex-col rounded-[2.5rem] p-7 sm:p-9 lg:min-h-[23rem]'

/** The big tile: what the weather is right now, or the welcome, loading and error states. */
export function CurrentTile({ target, units, weather, className = '' }: CurrentTileProps) {
  const { status, forecast, error, retry } = weather
  const at = { '--i': 1 } as CSSProperties

  if (!target) {
    return (
      <section aria-labelledby="current-heading" className={`${tile} ${className}`} style={at}>
        <div className="flex h-full flex-col justify-center gap-4">
          <CloudSun aria-hidden className="icon-cloud size-20" strokeWidth={1.2} />
          <h2
            id="current-heading"
            className="font-display text-4xl font-medium tracking-tight text-balance"
          >
            Where to?
          </h2>
          <p className="text-soft max-w-xs text-pretty">
            Search for a city, town or village to see its weather, or tap the target button to use
            your current location.
          </p>
        </div>
      </section>
    )
  }

  if (status === 'loading') {
    return (
      <section aria-labelledby="current-heading" className={`${tile} ${className}`} style={at}>
        <div role="status" aria-live="polite">
          <h2 id="current-heading" className="sr-only">
            Loading weather for {target.label}…
          </h2>
          <div aria-hidden className="space-y-6">
            <div className="shimmer h-8 w-3/4 rounded-xl" />
            <div className="shimmer h-4 w-1/2 rounded-lg" />
            <div className="shimmer mt-10 h-24 w-44 rounded-3xl" />
            <div className="shimmer h-6 w-32 rounded-lg" />
          </div>
        </div>
      </section>
    )
  }

  if (status === 'error' || !forecast) {
    return (
      <section aria-labelledby="current-heading" className={`${tile} ${className}`} style={at}>
        <div role="alert" className="flex h-full flex-col justify-center gap-4">
          <CloudOff aria-hidden className="icon-cloud size-16" strokeWidth={1.2} />
          <h2 id="current-heading" className="font-display text-2xl font-medium tracking-tight">
            {target.label}
          </h2>
          <p className="text-soft max-w-xs text-pretty">{errorMessage(error)}</p>
          <button
            type="button"
            onClick={retry}
            className="fx self-start rounded-full bg-[var(--ink)] px-6 py-3 font-semibold text-[var(--ink-inverse)]"
          >
            Try again
          </button>
        </div>
      </section>
    )
  }

  const { current, daily, timezone } = forecast
  const info = weatherInfo(current.weatherCode, current.isDay)
  const Icon = info.icon
  const today = daily[0]
  const temperature = formatTemp(current.temperature, units)

  return (
    <section aria-labelledby="current-heading" className={`${tile} ${className}`} style={at}>
      <h2
        id="current-heading"
        className="font-display text-2xl font-medium tracking-tight text-balance sm:text-3xl"
      >
        {target.label}
      </h2>
      <p className="text-soft mt-1 text-sm">
        {formatDayMonth(current.time)} · {formatClock(current.time)} local time ({timezone})
      </p>

      <div className="mt-auto flex items-end justify-between gap-3 pt-8">
        <div>
          {/* Keyed by the value, so a changed number rolls into place. The text is always the final value. */}
          <p
            key={temperature}
            aria-label="Temperature"
            className="roll font-display tnum text-[clamp(4.75rem,19vw,6rem)] leading-[0.88] font-medium tracking-[-0.03em]"
          >
            {temperature}
          </p>
          <p className="mt-4 text-xl font-medium">{info.label}</p>
          <p className="text-soft tnum mt-0.5 text-sm">
            H {formatTemp(today.temperatureMax, units)} · L{' '}
            {formatTemp(today.temperatureMin, units)}
          </p>
          <p className="sr-only">Wind from the {compassPoint(current.windDirection)}</p>
        </div>
        <Icon
          aria-hidden
          className={`icon-${info.motion} size-24 shrink-0 sm:size-28`}
          strokeWidth={1.2}
        />
      </div>
    </section>
  )
}
