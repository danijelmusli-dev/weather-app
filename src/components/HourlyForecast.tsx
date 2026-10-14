import { formatPercent, formatTemp } from '../lib/format'
import type { HourlyPoint } from '../lib/schemas'
import { formatClock } from '../lib/time'
import type { Units } from '../lib/units'
import { weatherInfo } from '../lib/weatherCodes'

export function HourlyForecast({ hours, units }: { hours: HourlyPoint[]; units: Units }) {
  return (
    <section aria-labelledby="hourly-heading">
      <h2
        id="hourly-heading"
        className="mb-2 text-sm font-semibold uppercase tracking-wide opacity-80"
      >
        Next 24 hours
      </h2>
      <ol className="flex gap-2 overflow-x-auto pb-2">
        {hours.map((hour, i) => {
          const info = weatherInfo(hour.weatherCode, hour.isDay)
          const Icon = info.icon
          return (
            <li
              key={hour.time}
              className="flex w-16 shrink-0 flex-col items-center gap-1 rounded-xl bg-white/10 px-2 py-3 text-sm"
              aria-label={`${i === 0 ? 'Now' : formatClock(hour.time)}, ${formatTemp(hour.temperature, units)}, ${info.label}`}
            >
              <span className="opacity-80">{i === 0 ? 'Now' : formatClock(hour.time)}</span>
              <Icon aria-hidden className="size-6" />
              <span className="font-medium">{formatTemp(hour.temperature, units)}</span>
              <span className="text-xs opacity-70">
                {formatPercent(hour.precipitationProbability)}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
