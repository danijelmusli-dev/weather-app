import { ChevronDown, History } from 'lucide-react'
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { placeLabel } from '../lib/place'
import type { Place } from '../lib/schemas'
import { CountryBadge } from './CountryBadge'

interface RecentSearchesProps {
  places: Place[]
  onSelect: (place: Place) => void
  onClear: () => void
}

/** The newest few stay one tap away; the rest live in the tab. */
const QUICK_PILLS = 3

/**
 * A row of small glass pills, plus a tab that opens the whole history. Every piece has its
 * own glass, so nothing sits bare on the sky.
 */
export function RecentSearches({ places, onSelect, onClear }: RecentSearchesProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const root = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  // Close on Escape (returning focus to the tab) and on any press outside.
  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      toggle.current?.focus()
    }
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  const empty = places.length === 0
  if (empty) return null

  return (
    <section ref={root} aria-labelledby="recent-heading" className="relative z-20">
      <ul className="flex flex-wrap items-center gap-2">
        <li>
          <h2 id="recent-heading" className="sr-only">
            Recent
          </h2>
          <button
            ref={toggle}
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((o) => !o)}
            className="glass fx text-soft flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium"
          >
            <History aria-hidden className="icon-history size-4" strokeWidth={1.75} />
            Recent <span className="tnum">({places.length})</span>
            <ChevronDown
              aria-hidden
              className={`size-4 transition-transform duration-500 ease-[var(--ease-spring)] ${open ? 'rotate-180' : ''}`}
            />
          </button>
        </li>
        {places.slice(0, QUICK_PILLS).map((place, i) => (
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
        <li className="rise-in" style={{ '--i': QUICK_PILLS } as CSSProperties}>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onClear()
            }}
            className="glass fx text-soft rounded-full px-4 py-2 text-sm font-medium"
          >
            Clear
          </button>
        </li>
      </ul>

      <div
        id={panelId}
        role="group"
        aria-label="All recent searches"
        hidden={!open}
        className="glass glass-dense glass-popover tab-open absolute top-[calc(100%+0.5rem)] right-0 left-0 max-h-72 overflow-auto rounded-[1.75rem] p-2"
      >
        {open && (
          <ul>
            {places.map((place, i) => (
              <li key={place.id} className="rise-in" style={{ '--i': i } as CSSProperties}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onSelect(place)
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left text-sm transition-[background-color,translate] duration-300 ease-[var(--ease-spring)] hover:translate-x-1 hover:bg-[color-mix(in_srgb,var(--ink)_15%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--ink)_15%,transparent)]"
                >
                  <CountryBadge code={place.country_code} />
                  {placeLabel(place)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
