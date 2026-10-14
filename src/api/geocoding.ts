import { geocodingResponseSchema, type Place } from '../lib/schemas'
import { isSearchable, normalizeQuery } from '../lib/sanitize'
import { fetchJson } from './http'

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search'

export async function searchPlaces(rawQuery: string, signal?: AbortSignal): Promise<Place[]> {
  const name = normalizeQuery(rawQuery)
  if (!isSearchable(name)) return []

  const params = new URLSearchParams({ name, count: '8', language: 'en', format: 'json' })
  const data = await fetchJson(`${GEOCODING_URL}?${params}`, geocodingResponseSchema, { signal })
  return data.results ?? []
}
