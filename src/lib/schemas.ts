import { z } from 'zod'

export const placeSchema = z.object({
  id: z.number().int(),
  name: z.string().min(1).max(200),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  country: z.string().max(200).optional(),
  country_code: z.string().length(2).optional(),
  admin1: z.string().max(200).optional(),
  timezone: z.string().max(100).optional(),
  population: z.number().optional(),
})

export const geocodingResponseSchema = z.object({
  // Open-Meteo omits `results` entirely when nothing matches.
  results: z.array(placeSchema).optional(),
})

export type Place = z.infer<typeof placeSchema>
