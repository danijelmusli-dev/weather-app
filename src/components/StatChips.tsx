import { Droplets, Sunrise, Sunset, Thermometer, Wind, type LucideIcon } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { compassPoint, formatPrecipitation, formatTemp, formatWind } from '../lib/format'
import type { CurrentConditions, DailyPoint } from '../lib/schemas'
import { formatClock, sunTimes } from '../lib/time'
import type { Units } from '../lib/units'

interface StatChipsProps {
  current: CurrentConditions
  today: DailyPoint
  units: Units
  className?: string
}

/** Six small floating glass chips: the numbers behind the headline. */
export function StatChips({ current, today, units, className = '' }: StatChipsProps) {
  const sun = sunTimes(today.sunrise, today.sunset)
  const stats: { icon: LucideIcon; label: string; value: ReactNode }[] = [
    {
      icon: Thermometer,
      label: 'Feels like',
      value: formatTemp(current.apparentTemperature, units),
    },
    { icon: Droplets, label: 'Humidity', value: `${Math.round(current.humidity)}%` },
    {
      icon: Wind,
      label: 'Wind',
      value: `${formatWind(current.windSpeed, units)} ${compassPoint(current.windDirection)}`,
    },
    {
      icon: Droplets,
      label: 'Precipitation',
      value: formatPrecipitation(current.precipitation, units),
    },
    { icon: Sunrise, label: 'Sunrise', value: sun ? formatClock(sun.sunrise) : '–' },
    { icon: Sunset, label: 'Sunset', value: sun ? formatClock(sun.sunset) : '–' },
  ]

  return (
    <dl className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 ${className}`}>
      {stats.map(({ icon: Icon, label, value }, i) => (
        <div
          key={label}
          className="glass tilt pop rounded-3xl p-4"
          style={{ '--i': 2 + i * 0.5 } as CSSProperties}
        >
          <dt className="text-soft flex items-center gap-1.5 text-sm">
            <Icon aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
            {label}
          </dt>
          <dd className="tnum mt-1.5 text-lg font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function StatSkeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 ${className}`}
    >
      {Array.from({ length: 6 }, (_, i) => (
        <div
          key={i}
          className="glass pop rounded-3xl p-4"
          style={{ '--i': 2 + i * 0.5 } as CSSProperties}
        >
          <div className="shimmer h-4 w-2/3 rounded-md" />
          <div className="shimmer mt-3 h-6 w-1/2 rounded-md" />
        </div>
      ))}
    </div>
  )
}
