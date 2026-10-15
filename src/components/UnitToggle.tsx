import type { Units } from '../lib/units'

interface UnitToggleProps {
  units: Units
  onChange: (units: Units) => void
}

const OPTIONS: { value: Units; label: string; name: string }[] = [
  { value: 'metric', label: '°C', name: '°C (Celsius, km/h, mm)' },
  { value: 'imperial', label: '°F', name: '°F (Fahrenheit, mph, inches)' },
]

/** Two segments and one pill that slides between them with a spring. */
export function UnitToggle({ units, onChange }: UnitToggleProps) {
  return (
    <div
      role="group"
      aria-label="Units"
      data-units={units}
      className="group/units relative grid grid-cols-2 rounded-full bg-[color-mix(in_srgb,var(--ink)_10%,transparent)] p-1"
    >
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-[var(--ink)] shadow-[0_4px_14px_-4px_rgb(0_0_0/0.4)] transition-transform duration-500 ease-[var(--ease-spring)] group-data-[units=imperial]/units:translate-x-full"
      />
      {OPTIONS.map((option) => {
        const active = units === option.value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            aria-label={option.name}
            onClick={() => onChange(option.value)}
            className={`fx relative z-10 min-w-12 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors duration-300 ${
              active ? 'text-[var(--ink-inverse)]' : ''
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
