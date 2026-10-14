import type { Units } from '../lib/units'

interface UnitToggleProps {
  units: Units
  onChange: (units: Units) => void
}

const OPTIONS: { value: Units; label: string; name: string }[] = [
  { value: 'metric', label: '°C', name: '°C (Celsius, km/h, mm)' },
  { value: 'imperial', label: '°F', name: '°F (Fahrenheit, mph, inches)' },
]

export function UnitToggle({ units, onChange }: UnitToggleProps) {
  return (
    <div role="group" aria-label="Units" className="glass-chip inline-flex rounded-full p-1">
      {OPTIONS.map((option) => {
        const active = units === option.value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            aria-label={option.name}
            onClick={() => onChange(option.value)}
            className={`min-w-12 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors duration-300 ${
              active ? 'bg-white text-slate-900' : 'hover:bg-white/15'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
