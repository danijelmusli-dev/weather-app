import { celsiusToFahrenheit, type Units } from './units'

/** Rounded temperature with a degree sign; avoids "-0°". */
export function formatTemp(celsius: number, units: Units): string {
  const value = units === 'imperial' ? celsiusToFahrenheit(celsius) : celsius
  const rounded = Math.round(value)
  return `${rounded === 0 ? 0 : rounded}°`
}

export function formatPercent(value: number | null): string {
  return value === null ? '–' : `${Math.round(value)}%`
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']

/** 0-360 degrees -> compass point ("N", "NE", ...). */
export function compassPoint(degrees: number): string {
  return COMPASS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8]
}
