import { CloudOff, CloudSun } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ApiError } from '../api/http'
import type { WeatherResult } from '../hooks/useWeather'
import type { WeatherTarget } from '../lib/place'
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

interface WeatherPanelProps {
  target: WeatherTarget | null
  units: Units
  weather: WeatherResult
}

function Card({ children }: { children: ReactNode }) {
  return <div className="glass rounded-[1.75rem] p-6 sm:p-8">{children}</div>
}

export function WeatherPanel({ target, units, weather }: WeatherPanelProps) {
  const { status, forecast, error, retry } = weather

  if (!target) {
    return (
      <Card>
        <div className="rise flex flex-col items-center gap-3 py-8 text-center">
          <CloudSun aria-hidden className="size-16" strokeWidth={1.2} />
          <h2 className="font-display text-2xl font-medium tracking-tight">Where to?</h2>
          <p className="text-soft max-w-sm text-pretty">
            Search for a city, town or village to see its weather, or tap the target button to use
            your current location.
          </p>
        </div>
      </Card>
    )
  }

  if (status === 'loading') {
    return (
      <Card>
        <div role="status" aria-live="polite" className="space-y-6">
          <span className="sr-only">Loading weather for {target.label}…</span>
          <div aria-hidden className="space-y-6">
            <div className="shimmer h-8 w-2/3 rounded-lg" />
            <div className="flex items-end justify-between">
              <div className="shimmer h-24 w-40 rounded-2xl" />
              <div className="shimmer size-24 rounded-full" />
            </div>
            <div className="grid grid-cols-3 gap-4 border-t border-white/15 pt-6">
              <div className="shimmer h-12 rounded-lg" />
              <div className="shimmer h-12 rounded-lg" />
              <div className="shimmer h-12 rounded-lg" />
            </div>
            <div className="shimmer h-32 rounded-2xl" />
          </div>
        </div>
      </Card>
    )
  }

  if (status === 'error' || !forecast) {
    return (
      <Card>
        <div role="alert" className="flex flex-col items-center gap-4 py-8 text-center">
          <CloudOff aria-hidden className="size-14" strokeWidth={1.2} />
          <p className="max-w-sm text-pretty">{errorMessage(error)}</p>
          <button
            type="button"
            onClick={retry}
            className="rounded-full bg-white px-5 py-2.5 font-semibold text-slate-900 transition-transform hover:scale-[1.03] active:scale-95"
          >
            Try again
          </button>
        </div>
      </Card>
    )
  }

  return (
    <Card>
      <div className="space-y-8">
        <CurrentWeatherCard
          placeName={target.label}
          timezone={forecast.timezone}
          current={forecast.current}
          today={forecast.daily[0]}
          units={units}
        />
        <div className="border-t border-white/15 pt-8">
          <HourlyForecast hours={forecast.hourly} units={units} />
        </div>
        <div className="border-t border-white/15 pt-8">
          <DailyForecast days={forecast.daily} units={units} />
        </div>
      </div>
    </Card>
  )
}
