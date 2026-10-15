import { z } from 'zod'
import './zodConfig'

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

// Open-Meteo returns local wall-clock times without an offset: "2026-10-14T20:15".
const localDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
const localDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const num = z.number().finite()
const wmoCode = z.number().int().min(0).max(99)
const dayFlag = z.union([z.literal(0), z.literal(1)])

export const forecastResponseSchema = z.object({
  timezone: z.string().min(1).max(100),
  utc_offset_seconds: z.number().int(),
  current: z.object({
    time: localDateTime,
    temperature_2m: num,
    apparent_temperature: num,
    relative_humidity_2m: num.min(0).max(100),
    is_day: dayFlag,
    weather_code: wmoCode,
    wind_speed_10m: num.min(0),
    wind_direction_10m: num.min(0).max(360),
    precipitation: num.min(0),
    cloud_cover: num.min(0).max(100),
  }),
  hourly: z.object({
    time: z.array(localDateTime),
    temperature_2m: z.array(num),
    weather_code: z.array(wmoCode),
    precipitation_probability: z.array(num.min(0).max(100).nullable()),
    is_day: z.array(dayFlag),
  }),
  daily: z.object({
    time: z.array(localDate),
    weather_code: z.array(wmoCode),
    temperature_2m_max: z.array(num),
    temperature_2m_min: z.array(num),
    sunrise: z.array(localDateTime.nullable()),
    sunset: z.array(localDateTime.nullable()),
    precipitation_probability_max: z.array(num.min(0).max(100).nullable()),
  }),
})

export type ForecastResponse = z.infer<typeof forecastResponseSchema>

export interface CurrentConditions {
  time: string
  temperature: number
  apparentTemperature: number
  humidity: number
  isDay: boolean
  weatherCode: number
  windSpeed: number
  windDirection: number
  precipitation: number
  /** % of the sky covered by cloud. */
  cloudCover: number
}

export interface HourlyPoint {
  time: string
  temperature: number
  weatherCode: number
  isDay: boolean
  precipitationProbability: number | null
}

export interface DailyPoint {
  date: string
  weatherCode: number
  temperatureMax: number
  temperatureMin: number
  sunrise: string | null
  sunset: string | null
  precipitationProbability: number | null
}

export interface Forecast {
  timezone: string
  current: CurrentConditions
  hourly: HourlyPoint[]
  daily: DailyPoint[]
}
