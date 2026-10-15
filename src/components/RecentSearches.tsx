import { History } from 'lucide-react'
import type { CSSProperties } from 'react'
import { placeLabel } from '../lib/place'
import type { Place } from '../lib/schemas'
import { CountryBadge } from './CountryBadge'

interface RecentSearchesProps {
  places: Place[]
  onSelect: (place: Place) => void
  onClear: () => void
}

/** A row of small glass pills. Every piece has its own glass, so nothing sits bare on the sky. */
export function RecentSearches({ places, onSelect, onClear }: RecentSearchesProps) {
  if (places.length === 0) return null

  return (
    <section aria-labelledby="recent-heading">
      <ul className="flex flex-wrap items-center gap-2">
        <li>
          <h2
            id="recent-heading"
            className="glass text-soft flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium"
          >
            <History aria-hidden className="size-4" strokeWidth={1.75} />
            Recent
          </h2>
        </li>
        {places.map((place, i) => (
          <li key={place.id} className="rise-in" style={{ '--i': i } as CSSProperties}>
            <button
              type="button"
              onClick={() => onSelect(place)}
              className="glass fx flex items-center gap-2 rounded-full px-4 py-2 text-sm"
            >
              <CountryBadge code={place.country_code} />
              {placeLabel(place)}
            </button>
          </li>
        ))}
        <li className="rise-in" style={{ '--i': places.length } as CSSProperties}>
          <button
            type="button"
            onClick={onClear}
            className="glass fx text-soft rounded-full px-4 py-2 text-sm font-medium"
          >
            Clear
          </button>
        </li>
      </ul>
    </section>
  )
}
