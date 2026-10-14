import type { Coordinates } from '../hooks/useWeather'

/** ~1.1 km precision: plenty for weather, and the exact position never leaves the browser. */
export function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100
}

/** Returns rounded coordinates, or null if the browser handed back anything implausible. */
export function toSafeCoordinates(latitude: number, longitude: number): Coordinates | null {
  const valid =
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  return valid
    ? { latitude: roundCoordinate(latitude), longitude: roundCoordinate(longitude) }
    : null
}
