import { Droplets, Sunrise, Sunset, Thermometer, Wind, type LucideIcon } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { compassPoint, formatPrecipitation, formatTemp, formatWind } from '../lib/format'
import type { CurrentConditions, DailyPoint } from '../lib/schemas'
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
    <section aria-labelledby="current-heading">
      <div className="rise" style={{ '--i': 0 } as CSSProperties}>
        <h2
          id="current-heading"
          className="font-display text-2xl font-medium tracking-tight text-balance sm:text-3xl"
        >
          {placeName}
        </h2>
        <p className="text-soft mt-1 text-sm">
          {formatDayMonth(current.time)} · {formatClock(current.time)} local time ({timezone})
        </p>
      </div>

      <div
        className="rise mt-6 flex items-end justify-between gap-4"
        style={{ '--i': 1 } as CSSProperties}
      >
        <div>
          <p
            className="font-display tnum text-[clamp(4.5rem,19vw,6rem)] leading-[0.9] font-light tracking-[-0.03em]"
            aria-label="Temperature"
          >
            {formatTemp(current.temperature, units)}
          </p>
          <p className="mt-4 text-xl font-medium">{info.label}</p>
          <p className="text-soft tnum mt-0.5 text-sm">
            H {formatTemp(today.temperatureMax, units)} · L{' '}
            {formatTemp(today.temperatureMin, units)}
          </p>
        </div>
        <Icon
          aria-hidden
          className="size-24 shrink-0 drop-shadow-[0_8px_18px_rgb(0_0_0/0.25)] sm:size-28"
          strokeWidth={1.2}
        />
      </div>

      <dl
        className="rise mt-8 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-white/15 pt-6 sm:grid-cols-3"
        style={{ '--i': 2 } as CSSProperties}
      >
        <Stat icon={Thermometer} label="Feels like">
          {formatTemp(current.apparentTemperature, units)}
        </Stat>
        <Stat icon={Droplets} label="Humidity">
          {Math.round(current.humidity)}%
        </Stat>
        <Stat icon={Wind} label="Wind">
          {formatWind(current.windSpeed, units)} {compassPoint(current.windDirection)}
        </Stat>
        <Stat icon={Droplets} label="Precipitation">
          {formatPrecipitation(current.precipitation, units)}
        </Stat>
        <Stat icon={Sunrise} label="Sunrise">
          {sun ? formatClock(sun.sunrise) : '–'}
        </Stat>
        <Stat icon={Sunset} label="Sunset">
          {sun ? formatClock(sun.sunset) : '–'}
        </Stat>
      </dl>
    </section>
  )
}

function Stat({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon
  label: string
  children: ReactNode
}) {
  return (
    <div>
      <dt className="text-soft flex items-center gap-1.5 text-sm">
        <Icon aria-hidden className="size-4" strokeWidth={1.75} />
        {label}
      </dt>
      <dd className="tnum mt-1 text-lg font-medium">{children}</dd>
    </div>
  )
}
