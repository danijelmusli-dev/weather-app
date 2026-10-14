import { z } from 'zod'

export const unitsSchema = z.enum(['metric', 'imperial'])
export type Units = z.infer<typeof unitsSchema>

// The API always returns metric (°C, km/h, mm); conversion happens on the client
// so switching units never triggers a new request.
export const celsiusToFahrenheit = (c: number) => (c * 9) / 5 + 32
export const kmhToMph = (kmh: number) => kmh / 1.609344
export const mmToInches = (mm: number) => mm / 25.4
