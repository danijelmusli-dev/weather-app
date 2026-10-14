import { History } from 'lucide-react'
import { flagEmoji, placeLabel } from '../lib/place'
import type { Place } from '../lib/schemas'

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
        <h2
          id="recent-heading"
          className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide opacity-80"
        >
          <History aria-hidden className="size-4" />
          Recent
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="rounded text-sm underline opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-white"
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
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm ring-1 ring-white/20 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
            >
              <span aria-hidden>{flagEmoji(place.country_code)}</span>
              {placeLabel(place)}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
