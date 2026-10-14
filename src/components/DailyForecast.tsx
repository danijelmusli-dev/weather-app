import { formatPercent, formatTemp } from '../lib/format'
import type { DailyPoint } from '../lib/schemas'
import { formatWeekday } from '../lib/time'
import type { Units } from '../lib/units'
import { weatherInfo } from '../lib/weatherCodes'

export function DailyForecast({ days, units }: { days: DailyPoint[]; units: Units }) {
  return (
    <section aria-labelledby="daily-heading">
      <h2
        id="daily-heading"
        className="mb-2 text-sm font-semibold uppercase tracking-wide opacity-80"
      >
        7-day forecast
      </h2>
      <ul className="divide-y divide-white/10">
        {days.map((day, i) => {
          const info = weatherInfo(day.weatherCode, true)
          const Icon = info.icon
          return (
            <li key={day.date} className="flex items-center gap-3 py-2">
              <span className="w-14 font-medium">{formatWeekday(day.date, i)}</span>
              <Icon aria-hidden className="size-6 shrink-0" />
              <span className="flex-1 text-sm opacity-80">{info.label}</span>
              <span className="w-10 text-right text-xs opacity-70">
                {formatPercent(day.precipitationProbability)}
              </span>
              <span className="w-24 text-right">
                <span className="font-medium">{formatTemp(day.temperatureMax, units)}</span>
                <span className="opacity-70"> / {formatTemp(day.temperatureMin, units)}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
