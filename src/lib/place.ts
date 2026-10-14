import type { Place } from './schemas'

/** "Zagreb, Grad Zagreb, Croatia" — region/country disambiguate same-named places. */
export function placeLabel(place: Place): string {
  const parts = [place.name, place.admin1, place.country].filter(
    (part, i, all): part is string => Boolean(part) && all.indexOf(part) === i,
  )
  return parts.join(', ')
}

/** Country code -> flag emoji via regional indicator symbols. */
export function flagEmoji(countryCode?: string): string {
  if (!countryCode || !/^[A-Za-z]{2}$/.test(countryCode)) return ''
  const base = 0x1f1e6 - 'A'.charCodeAt(0)
  return String.fromCodePoint(...[...countryCode.toUpperCase()].map((c) => base + c.charCodeAt(0)))
}

/** What the weather panel needs: a heading and coordinates. A GPS fix has no place name. */
export interface WeatherTarget {
  label: string
  latitude: number
  longitude: number
}

export function placeTarget(place: Place): WeatherTarget {
  return { label: placeLabel(place), latitude: place.latitude, longitude: place.longitude }
}
