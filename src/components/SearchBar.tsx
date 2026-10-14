import { Search } from 'lucide-react'
import { useId, useState, type KeyboardEvent } from 'react'
import { useLocationSearch } from '../hooks/useLocationSearch'
import { flagEmoji, placeLabel } from '../lib/place'
import { isSearchable, MAX_QUERY_LENGTH, normalizeQuery } from '../lib/sanitize'
import type { Place } from '../lib/schemas'

interface SearchBarProps {
  onSelect: (place: Place) => void
  /** Pre-fills the input with this place; remount (change `key`) to show a different one. */
  initialPlace?: Place | null
}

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

  return (
    <div className="relative w-full">
      <label htmlFor={`${listId}-input`} className="sr-only">
        Search for a city, town or village
      </label>
      <div className="relative">
        <Search
          aria-hidden
          className="absolute left-3 top-1/2 size-5 -translate-y-1/2 opacity-70"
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
          className="w-full rounded-xl bg-white/10 py-3 pl-10 pr-4 outline-none ring-1 ring-white/20 placeholder:text-white/60 focus:ring-2 focus:ring-white/70"
        />
      </div>

      <ul
        id={listId}
        role="listbox"
        aria-label="Matching places"
        hidden={!showList}
        className="absolute z-10 mt-2 max-h-72 w-full overflow-auto rounded-xl bg-slate-900/95 p-1 shadow-xl ring-1 ring-white/15"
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
              className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 ${i === active ? 'bg-white/20' : ''}`}
            >
              <span aria-hidden>{flagEmoji(place.country_code)}</span>
              <span>{placeLabel(place)}</span>
            </li>
          ))}
      </ul>

      <p
        role="status"
        aria-live="polite"
        className={message && !showList ? 'mt-2 px-1 text-sm opacity-80' : 'sr-only'}
      >
        {message}
      </p>
    </div>
  )
}
