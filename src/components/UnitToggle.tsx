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
    <div
      role="group"
      aria-label="Units"
      className="inline-flex rounded-xl bg-white/10 p-1 ring-1 ring-white/20"
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={units === option.value}
          aria-label={option.name}
          onClick={() => onChange(option.value)}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-white ${
            units === option.value ? 'bg-white/25' : 'opacity-70 hover:opacity-100'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
