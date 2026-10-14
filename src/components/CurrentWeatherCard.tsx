import { Droplets, Sunrise, Sunset, Thermometer, Wind } from 'lucide-react'
import { compassPoint, formatPrecipitation, formatTemp, formatWind } from '../lib/format'
import type { DailyPoint, CurrentConditions } from '../lib/schemas'
import { formatClock, formatDayMonth, sunTimes } from '../lib/time'
import type { Units } from '../lib/units'
import { weatherInfo } from '../lib/weatherCodes'

interface CurrentWeatherCardProps {
  placeName: string
  timezone: string
  current: CurrentConditions
  today: DailyPoint
  units: Units
}

export function CurrentWeatherCard({
  placeName,
  timezone,
  current,
  today,
  units,
}: CurrentWeatherCardProps) {
  const info = weatherInfo(current.weatherCode, current.isDay)
  const Icon = info.icon
  const sun = sunTimes(today.sunrise, today.sunset)

  return (
    <section aria-labelledby="current-heading" className="space-y-4">
      <div>
        <h2 id="current-heading" className="text-xl font-semibold">
          {placeName}
        </h2>
        <p className="text-sm opacity-80">
          {formatDayMonth(current.time)} · {formatClock(current.time)} local time ({timezone})
        </p>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-7xl font-light leading-none" aria-label="Temperature">
            {formatTemp(current.temperature, units)}
          </p>
          <p className="mt-2 text-lg">{info.label}</p>
          <p className="text-sm opacity-80">
            H {formatTemp(today.temperatureMax, units)} · L{' '}
            {formatTemp(today.temperatureMin, units)}
          </p>
        </div>
        <Icon aria-hidden className="size-20 shrink-0" strokeWidth={1.25} />
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm">
        <Stat icon={<Thermometer aria-hidden className="size-4" />} label="Feels like">
          {formatTemp(current.apparentTemperature, units)}
        </Stat>
        <Stat icon={<Droplets aria-hidden className="size-4" />} label="Humidity">
          {Math.round(current.humidity)}%
        </Stat>
        <Stat icon={<Wind aria-hidden className="size-4" />} label="Wind">
          {formatWind(current.windSpeed, units)} {compassPoint(current.windDirection)}
        </Stat>
        <Stat icon={<Droplets aria-hidden className="size-4" />} label="Precipitation">
          {formatPrecipitation(current.precipitation, units)}
        </Stat>
        <Stat icon={<Sunrise aria-hidden className="size-4" />} label="Sunrise">
          {sun ? formatClock(sun.sunrise) : '–'}
        </Stat>
        <Stat icon={<Sunset aria-hidden className="size-4" />} label="Sunset">
          {sun ? formatClock(sun.sunset) : '–'}
        </Stat>
      </dl>
    </section>
  )
}

function Stat({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="rounded-xl bg-white/10 p-3">
      <dt className="flex items-center gap-1.5 opacity-80">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 font-medium">{children}</dd>
    </div>
  )
}
