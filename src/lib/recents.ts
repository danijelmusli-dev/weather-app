import { z } from 'zod'
import { placeSchema, type Place } from './schemas'

export const MAX_RECENT = 20
export const recentPlacesSchema = z.array(placeSchema).max(MAX_RECENT)

/** Newest first, one entry per place (by geoname id), capped at MAX_RECENT. */
export function addRecent(list: Place[], place: Place): Place[] {
  return [place, ...list.filter((p) => p.id !== place.id)].slice(0, MAX_RECENT)
}
