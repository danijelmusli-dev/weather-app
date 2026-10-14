import { Droplet } from 'lucide-react'
import { useId, type CSSProperties } from 'react'
import { areaPath, scaleToBox, smoothPath } from '../lib/chart'
import { formatPercent, formatTemp } from '../lib/format'
import type { HourlyPoint } from '../lib/schemas'
import { formatClock } from '../lib/time'
import type { Units } from '../lib/units'
import { weatherInfo } from '../lib/weatherCodes'

const COLUMN = 56 // px per hour
const PLOT = 52 // px height of the temperature curve
const PLOT_TOP = 64 // px from the top of a column to the curve (time label + icon)

export function HourlyForecast({ hours, units }: { hours: HourlyPoint[]; units: Units }) {
  const gradientId = useId()
  const width = hours.length * COLUMN
  const ys = scaleToBox(
    hours.map((h) => h.temperature),
    PLOT,
    8,
  )
  const points = hours.map((_, i) => ({ x: i * COLUMN + COLUMN / 2, y: ys[i] }))

  return (
    <section
      aria-labelledby="hourly-heading"
      className="rise"
      style={{ '--i': 3 } as CSSProperties}
    >
      <h2 id="hourly-heading" className="mb-3 text-base font-semibold">
        Next 24 hours
      </h2>
      {/* Focusable so keyboard users can scroll it with the arrow keys. */}
      <div
        role="group"
        aria-label="Hourly forecast, scroll sideways for later hours"
        tabIndex={0}
        className="-mx-6 overflow-x-auto px-6 pb-2 sm:-mx-8 sm:px-8"
      >
        <div className="relative" style={{ width }}>
          {/* The curve is decoration: every temperature is also written out below it. */}
          <svg
            aria-hidden
            className="absolute left-0"
            style={{ top: PLOT_TOP, width, height: PLOT }}
            viewBox={`0 0 ${width} ${PLOT}`}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={areaPath(points, PLOT)} fill={`url(#${gradientId})`} />
            <path
              d={smoothPath(points)}
              fill="none"
              stroke="#fff"
              strokeOpacity="0.9"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {points.map((p, i) => (
              <circle
                key={hours[i].time}
                cx={p.x}
                cy={p.y}
                r={i === 0 ? 4.5 : 2.5}
                fill="#fff"
                fillOpacity={i === 0 ? 1 : 0.85}
              />
            ))}
          </svg>

          <ol className="relative flex">
            {hours.map((hour, i) => {
              const info = weatherInfo(hour.weatherCode, hour.isDay)
              const Icon = info.icon
              const label = i === 0 ? 'Now' : formatClock(hour.time)
              return (
                <li
                  key={hour.time}
                  className="flex shrink-0 flex-col items-center text-sm"
                  style={{ width: COLUMN }}
                  aria-label={`${label}, ${formatTemp(hour.temperature, units)}, ${info.label}`}
                >
                  <span className={`tnum h-6 ${i === 0 ? 'font-semibold' : 'text-soft'}`}>
                    {label}
                  </span>
                  <Icon aria-hidden className="mt-1 size-7" strokeWidth={1.5} />
                  <span style={{ height: PLOT + 20 }} aria-hidden />
                  <span className="tnum text-base font-medium">
                    {formatTemp(hour.temperature, units)}
                  </span>
                  <span className="text-soft tnum mt-0.5 flex items-center gap-0.5 text-xs">
                    <Droplet aria-hidden className="size-3" />
                    {formatPercent(hour.precipitationProbability)}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
