import { celsiusToFahrenheit, kmhToMph, mmToInches, type Units } from './units'

/** Rounded temperature with a degree sign; avoids "-0°". */
export function formatTemp(celsius: number, units: Units): string {
  const value = units === 'imperial' ? celsiusToFahrenheit(celsius) : celsius
  const rounded = Math.round(value)
  return `${rounded === 0 ? 0 : rounded}°`
}

export function formatWind(kmh: number, units: Units): string {
  return units === 'imperial' ? `${Math.round(kmhToMph(kmh))} mph` : `${Math.round(kmh)} km/h`
}

export function formatPrecipitation(mm: number, units: Units): string {
  return units === 'imperial' ? `${mmToInches(mm).toFixed(2)} in` : `${Number(mm.toFixed(1))} mm`
}

export function formatPercent(value: number | null): string {
  return value === null ? '–' : `${Math.round(value)}%`
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']

/** 0-360 degrees -> compass point ("N", "NE", ...). */
export function compassPoint(degrees: number): string {
  return COMPASS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8]
}
