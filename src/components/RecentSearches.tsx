import { History } from 'lucide-react'
import { placeLabel } from '../lib/place'
import type { Place } from '../lib/schemas'
import { CountryBadge } from './CountryBadge'

interface RecentSearchesProps {
  places: Place[]
  onSelect: (place: Place) => void
  onClear: () => void
}

export function RecentSearches({ places, onSelect, onClear }: RecentSearchesProps) {
  if (places.length === 0) return null

  return (
    <section aria-labelledby="recent-heading">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="recent-heading" className="text-soft flex items-center gap-1.5 text-sm font-medium">
          <History aria-hidden className="size-4" strokeWidth={1.75} />
          Recent
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="text-soft rounded px-1 text-sm underline underline-offset-4 hover:text-white"
        >
          Clear
        </button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {places.map((place) => (
          <li key={place.id}>
            <button
              type="button"
              onClick={() => onSelect(place)}
              className="glass-chip flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition-colors hover:bg-white/10"
            >
              <CountryBadge code={place.country_code} />
              {placeLabel(place)}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
