import { Droplet } from 'lucide-react'
import type { CSSProperties } from 'react'
import { rangeBar } from '../lib/chart'
import { formatPercent, formatTemp } from '../lib/format'
import type { DailyPoint } from '../lib/schemas'
import { formatWeekday } from '../lib/time'
import type { Units } from '../lib/units'
import { weatherInfo } from '../lib/weatherCodes'

export function DailyForecast({ days, units }: { days: DailyPoint[]; units: Units }) {
  const weekMin = Math.min(...days.map((d) => d.temperatureMin))
  const weekMax = Math.max(...days.map((d) => d.temperatureMax))

  return (
    <section aria-labelledby="daily-heading" className="rise" style={{ '--i': 4 } as CSSProperties}>
      <h2 id="daily-heading" className="mb-1 text-base font-semibold">
        7-day forecast
      </h2>
      <ul className="divide-y divide-white/15">
        {days.map((day, i) => {
          const info = weatherInfo(day.weatherCode, true)
          const Icon = info.icon
          const bar = rangeBar(day.temperatureMin, day.temperatureMax, weekMin, weekMax)
          return (
            <li key={day.date} className="flex items-center gap-3 py-3 text-sm sm:gap-4">
              <span className="w-12 shrink-0 font-medium">{formatWeekday(day.date, i)}</span>
              <Icon aria-hidden className="size-6 shrink-0" strokeWidth={1.5} />
              <span className="text-soft hidden min-w-0 flex-1 truncate sm:block">
                {info.label}
              </span>
              <span className="text-soft tnum flex w-12 shrink-0 items-center justify-end gap-0.5 text-xs">
                <Droplet aria-hidden className="size-3" />
                <span className="sr-only">Chance of precipitation </span>
                {formatPercent(day.precipitationProbability)}
              </span>
              <span className="text-soft tnum w-9 shrink-0 text-right">
                {formatTemp(day.temperatureMin, units)}
              </span>
              <span
                aria-hidden
                className="relative h-1.5 min-w-10 flex-1 rounded-full bg-white/20 sm:max-w-40"
              >
                <span
                  className="absolute inset-y-0 rounded-full bg-white"
                  style={{ left: `${bar.left}%`, width: `${bar.width}%` }}
                />
              </span>
              <span className="tnum w-9 shrink-0 font-medium">
                {formatTemp(day.temperatureMax, units)}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
