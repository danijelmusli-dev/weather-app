import { useEffect, useState } from 'react'
import { searchPlaces } from '../api/geocoding'
import { ApiError, isAbortError } from '../api/http'
import { isSearchable, normalizeQuery } from '../lib/sanitize'
import type { Place } from '../lib/schemas'
import { useDebounce } from './useDebounce'

export type SearchStatus = 'idle' | 'loading' | 'success' | 'error'

interface SearchResult {
  query: string
  results: Place[]
  error: ApiError | null
}

export const SEARCH_DEBOUNCE_MS = 300

/**
 * Debounced autocomplete. Each new query aborts the previous request. The
 * settled result is tagged with the query it belongs to, and status is derived
 * during render: a result for any other query counts as "loading", so a stale
 * response can never be shown for a newer query.
 */
export function useLocationSearch(input: string) {
  const query = normalizeQuery(useDebounce(input, SEARCH_DEBOUNCE_MS))
  const [settled, setSettled] = useState<SearchResult | null>(null)
  const searchable = isSearchable(query)

  useEffect(() => {
    if (!searchable) return
    const controller = new AbortController()

    searchPlaces(query, controller.signal)
      .then((results) => setSettled({ query, results, error: null }))
      .catch((error: unknown) => {
        if (isAbortError(error)) return
        const apiError =
          error instanceof ApiError ? error : new ApiError('network', 'Unexpected error')
        setSettled({ query, results: [], error: apiError })
      })

    return () => controller.abort()
  }, [query, searchable])

  if (!searchable) {
    return { query, status: 'idle' as SearchStatus, results: [] as Place[], error: null }
  }
  if (settled?.query !== query) {
    return { query, status: 'loading' as SearchStatus, results: [] as Place[], error: null }
  }
  return {
    query,
    status: (settled.error ? 'error' : 'success') as SearchStatus,
    results: settled.results,
    error: settled.error,
  }
}
