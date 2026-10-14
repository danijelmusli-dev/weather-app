import type { ApiError } from '../api/http'
import { useWeather } from '../hooks/useWeather'
import { placeLabel } from '../lib/place'
import type { Place } from '../lib/schemas'
import type { Units } from '../lib/units'
import { CurrentWeatherCard } from './CurrentWeatherCard'
import { DailyForecast } from './DailyForecast'
import { HourlyForecast } from './HourlyForecast'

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

export function WeatherPanel({ place, units }: { place: Place | null; units: Units }) {
  const { status, forecast, error, retry } = useWeather(place)

  if (!place) {
    return (
      <p className="py-8 text-center opacity-80">
        Search for a city, town or village to see its weather.
      </p>
    )
  }

  if (status === 'loading') {
    return (
      <div role="status" aria-live="polite" className="space-y-4 py-4">
        <span className="sr-only">Loading weather for {placeLabel(place)}…</span>
        <div aria-hidden className="h-6 w-2/3 animate-pulse rounded bg-white/15" />
        <div aria-hidden className="h-24 animate-pulse rounded-xl bg-white/15" />
        <div aria-hidden className="h-32 animate-pulse rounded-xl bg-white/15" />
      </div>
    )
  }

  if (status === 'error' || !forecast) {
    return (
      <div role="alert" className="space-y-3 py-6 text-center">
        <p>{errorMessage(error)}</p>
        <button
          type="button"
          onClick={retry}
          className="rounded-lg bg-white/15 px-4 py-2 font-medium ring-1 ring-white/30 hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <CurrentWeatherCard
        placeName={placeLabel(place)}
        timezone={forecast.timezone}
        current={forecast.current}
        today={forecast.daily[0]}
        units={units}
      />
      <HourlyForecast hours={forecast.hourly} units={units} />
      <DailyForecast days={forecast.daily} units={units} />
    </div>
  )
}
