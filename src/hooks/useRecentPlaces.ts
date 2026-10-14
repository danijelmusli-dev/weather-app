import { useCallback } from 'react'
import { addRecent, recentPlacesSchema } from '../lib/recents'
import type { Place } from '../lib/schemas'
import { usePersistentState } from './usePersistentState'

const NO_PLACES: Place[] = []

/** Last few places the user looked at. Stored only in this browser's localStorage. */
export function useRecentPlaces() {
  const [recents, setRecents] = usePersistentState('recent-places', recentPlacesSchema, NO_PLACES)

  const add = useCallback(
    (place: Place) => setRecents(addRecent(recents, place)),
    [recents, setRecents],
  )
  const clear = useCallback(() => setRecents(NO_PLACES), [setRecents])

  return { recents, add, clear }
}
