export const MAX_QUERY_LENGTH = 100
export const MIN_QUERY_LENGTH = 2

/**
 * Normalises raw search input: strips control characters, collapses
 * whitespace, trims and caps the length. Output is safe to put in a URL
 * (still encoded by URLSearchParams) and to send to the geocoding API.
 */
export function normalizeQuery(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_QUERY_LENGTH)
    .trim()
}

export function isSearchable(query: string): boolean {
  return query.length >= MIN_QUERY_LENGTH
}
