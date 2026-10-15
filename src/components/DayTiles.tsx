import { Droplet } from 'lucide-react'
import type { CSSProperties } from 'react'
import { rangeBar } from '../lib/chart'
import { formatPercent, formatTemp } from '../lib/format'
import type { DailyPoint } from '../lib/schemas'
import { formatWeekday } from '../lib/time'
import type { Units } from '../lib/units'
import { weatherInfo } from '../lib/weatherCodes'

interface DayTilesProps {
  days: DailyPoint[]
  units: Units
  className?: string
}

/** Desktop shows five tall tiles; on phones all days sit in one sideways-scrolling row. */
const DESKTOP_DAYS = 5

export function DayTiles({ days, units, className = '' }: DayTilesProps) {
  const weekMin = Math.min(...days.map((d) => d.temperatureMin))
  const weekMax = Math.max(...days.map((d) => d.temperatureMax))

  return (
    <section aria-label="Daily forecast" className={className}>
      {/* Focusable so keyboard users can scroll it with the arrow keys. */}
      <ul
        tabIndex={0}
        aria-label="Daily forecast, scroll sideways for later days"
        className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pt-1 pb-3 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:grid lg:grid-cols-5 lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-0"
      >
        {days.map((day, i) => {
          const info = weatherInfo(day.weatherCode, true)
          const Icon = info.icon
          const bar = rangeBar(day.temperatureMin, day.temperatureMax, weekMin, weekMax)
          return (
            <li
              key={day.date}
              style={{ '--i': 4 + i * 0.6 } as CSSProperties}
              className={`glass tilt pop flex w-[9.5rem] shrink-0 snap-start flex-col items-center gap-2.5 rounded-[1.9rem] px-4 py-5 text-center lg:w-auto ${
                i >= DESKTOP_DAYS ? 'lg:hidden' : ''
              }`}
            >
              <span className="font-medium">{formatWeekday(day.date, i)}</span>
              <Icon
                aria-hidden
                className={`icon-${info.motion} size-9`}
                strokeWidth={1.4}
                style={{ '--i': i } as CSSProperties}
              />
              <span className="text-soft tnum flex items-center gap-0.5 text-xs">
                <Droplet aria-hidden className="icon-drop size-3" />
                <span className="sr-only">Chance of precipitation </span>
                {formatPercent(day.precipitationProbability)}
              </span>
              <span className="flex w-full items-center gap-2">
                <span className="text-soft tnum w-9 text-right text-sm">
                  <span className="sr-only">Low </span>
                  {formatTemp(day.temperatureMin, units)}
                </span>
                <span
                  aria-hidden
                  className="relative h-1.5 flex-1 rounded-full bg-[color-mix(in_srgb,var(--ink)_18%,transparent)]"
                >
                  <span
                    className="grow-bar absolute inset-y-0 rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--ink)]"
                    style={
                      { left: `${bar.left}%`, width: `${bar.width}%`, '--i': i } as CSSProperties
                    }
                  />
                </span>
                <span className="tnum w-9 text-sm font-semibold">
                  <span className="sr-only">High </span>
                  {formatTemp(day.temperatureMax, units)}
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function DaySkeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`-mx-4 flex gap-3 overflow-hidden px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-5 lg:px-0 ${className}`}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <div
          key={i}
          className="glass pop h-44 w-[9.5rem] shrink-0 rounded-[1.9rem] p-5 lg:w-auto"
          style={{ '--i': 4 + i * 0.6 } as CSSProperties}
        >
          <div className="shimmer mx-auto h-4 w-12 rounded-md" />
          <div className="shimmer mx-auto mt-5 size-9 rounded-full" />
          <div className="shimmer mx-auto mt-8 h-1.5 w-full rounded-full" />
        </div>
      ))}
    </div>
  )
}
