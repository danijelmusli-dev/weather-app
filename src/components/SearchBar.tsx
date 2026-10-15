import { Search } from 'lucide-react'
import { useId, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { useLocationSearch } from '../hooks/useLocationSearch'
import { placeLabel } from '../lib/place'
import { isSearchable, MAX_QUERY_LENGTH, normalizeQuery } from '../lib/sanitize'
import type { Place } from '../lib/schemas'
import { CountryBadge } from './CountryBadge'

interface SearchBarProps {
  onSelect: (place: Place) => void
  /** Pre-fills the input with this place; remount (change `key`) to show a different one. */
  initialPlace?: Place | null
}

/**
 * The search field. It has no surface of its own: it lives inside the ControlBar, and its
 * dropdown anchors to the whole bar (the nearest positioned ancestor).
 */
export function SearchBar({ onSelect, initialPlace = null }: SearchBarProps) {
  const listId = useId()
  const [input, setInput] = useState(() => (initialPlace ? placeLabel(initialPlace) : ''))
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [selectedLabel, setSelectedLabel] = useState<string | null>(() =>
    initialPlace ? placeLabel(initialPlace) : null,
  )
  // While the input still shows a chosen place's label there is nothing to search for.
  const query = input === selectedLabel ? '' : input
  const { status, results, error } = useLocationSearch(query)

  const searchable = isSearchable(normalizeQuery(query))
  const showList = open && searchable && status === 'success' && results.length > 0
  const optionId = (i: number) => `${listId}-opt-${i}`

  function choose(place: Place) {
    const label = placeLabel(place)
    setInput(label)
    setSelectedLabel(label)
    setOpen(false)
    setActive(-1)
    onSelect(place)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        if (!showList) return setOpen(true)
        setActive((i) => (i + 1) % results.length)
        break
      case 'ArrowUp':
        event.preventDefault()
        if (showList) setActive((i) => (i <= 0 ? results.length - 1 : i - 1))
        break
      case 'Enter':
        if (showList) {
          event.preventDefault()
          choose(results[active >= 0 ? active : 0])
        }
        break
      case 'Escape':
        if (open) {
          event.preventDefault()
          setOpen(false)
          setActive(-1)
        }
        break
    }
  }

  let message = ''
  if (searchable && open) {
    if (status === 'loading') message = 'Searching…'
    else if (status === 'error')
      message =
        error?.kind === 'rate-limit'
          ? 'Too many searches. Please wait a moment.'
          : 'Could not load places. Try again.'
    else if (status === 'success' && results.length === 0) message = 'No places found.'
    else if (showList) message = `${results.length} places found. Use arrow keys to navigate.`
  }

  // It lives inside the bar's own glass, where a second blur cannot see the tiles behind it,
  // so it is nearly solid instead: the recents and tiles beneath must never show through.
  const popover =
    'glass glass-dense bg-[color-mix(in_srgb,color-mix(in_srgb,var(--sky-top)_80%,var(--glass-tint))_94%,transparent)] absolute top-[calc(100%+0.75rem)] right-0 left-0 z-40 rounded-[1.75rem]'

  return (
    <div className="flex min-w-0 flex-1 items-center">
      <label htmlFor={`${listId}-input`} className="sr-only">
        Search for a city, town or village
      </label>
      <Search
        aria-hidden
        className="text-soft pointer-events-none ml-4 size-5 shrink-0 transition-transform duration-500 ease-[var(--ease-spring)] group-focus-within:scale-125 group-focus-within:-rotate-12"
      />
      <input
        id={`${listId}-input`}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        maxLength={MAX_QUERY_LENGTH}
        placeholder="Search city, town or village…"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
        value={input}
        onChange={(e) => {
          setInput(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="placeholder:text-soft h-full min-w-0 flex-1 bg-transparent px-3 text-base outline-none"
      />

      <ul
        id={listId}
        role="listbox"
        aria-label="Matching places"
        hidden={!showList}
        className={`${popover} max-h-80 overflow-auto p-2`}
      >
        {showList &&
          results.map((place, i) => (
            <li
              key={place.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(place)}
              onMouseMove={() => setActive(i)}
              style={{ '--i': i } as CSSProperties}
              className={`rise-in flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 transition-[background-color,translate] duration-300 ease-[var(--ease-spring)] ${
                i === active
                  ? 'translate-x-1 bg-[color-mix(in_srgb,var(--ink)_15%,transparent)]'
                  : ''
              }`}
            >
              <CountryBadge code={place.country_code} />
              <span>{placeLabel(place)}</span>
            </li>
          ))}
      </ul>

      <p
        role="status"
        aria-live="polite"
        className={
          message && !showList ? `${popover} rise-in text-soft px-5 py-3.5 text-sm` : 'sr-only'
        }
      >
        {message}
      </p>
    </div>
  )
}
