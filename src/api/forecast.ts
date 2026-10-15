import { forecastResponseSchema, type Forecast, type ForecastResponse } from '../lib/schemas'
import { sameHour } from '../lib/time'
import { ApiError, fetchJson } from './http'

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
export const HOURLY_COUNT = 24

const CURRENT_FIELDS = [
  'temperature_2m',
  'apparent_temperature',
  'relative_humidity_2m',
  'is_day',
  'weather_code',
  'wind_speed_10m',
  'wind_direction_10m',
  'precipitation',
  'cloud_cover',
]
const HOURLY_FIELDS = ['temperature_2m', 'weather_code', 'precipitation_probability', 'is_day']
const DAILY_FIELDS = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'sunrise',
  'sunset',
  'precipitation_probability_max',
]

function invalid(): never {
  throw new ApiError('invalid-response', 'Forecast data was inconsistent')
}

/** Turns the column-oriented API payload into rows, starting hourly at the current hour. */
export function toForecast(data: ForecastResponse): Forecast {
  const { current, hourly, daily } = data

  const hourlyLength = hourly.time.length
  if (
    [
      hourly.temperature_2m,
      hourly.weather_code,
      hourly.precipitation_probability,
      hourly.is_day,
    ].some((column) => column.length !== hourlyLength)
  ) {
    invalid()
  }

  const dailyLength = daily.time.length
  if (
    [
      daily.weather_code,
      daily.temperature_2m_max,
      daily.temperature_2m_min,
      daily.sunrise,
      daily.sunset,
      daily.precipitation_probability_max,
    ].some((column) => column.length !== dailyLength)
  ) {
    invalid()
  }

  const start = hourly.time.findIndex((time) => sameHour(time, current.time))
  if (start === -1 || dailyLength === 0) invalid()

  return {
    timezone: data.timezone,
    current: {
      time: current.time,
      temperature: current.temperature_2m,
      apparentTemperature: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      isDay: current.is_day === 1,
      weatherCode: current.weather_code,
      windSpeed: current.wind_speed_10m,
      windDirection: current.wind_direction_10m,
      precipitation: current.precipitation,
      cloudCover: current.cloud_cover,
    },
    hourly: hourly.time.slice(start, start + HOURLY_COUNT).map((time, i) => ({
      time,
      temperature: hourly.temperature_2m[start + i],
      weatherCode: hourly.weather_code[start + i],
      isDay: hourly.is_day[start + i] === 1,
      precipitationProbability: hourly.precipitation_probability[start + i],
    })),
    daily: daily.time.map((date, i) => ({
      date,
      weatherCode: daily.weather_code[i],
      temperatureMax: daily.temperature_2m_max[i],
      temperatureMin: daily.temperature_2m_min[i],
      sunrise: daily.sunrise[i],
      sunset: daily.sunset[i],
      precipitationProbability: daily.precipitation_probability_max[i],
    })),
  }
}

export async function getForecast(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<Forecast> {
  const validLat = Number.isFinite(latitude) && latitude >= -90 && latitude <= 90
  const validLon = Number.isFinite(longitude) && longitude >= -180 && longitude <= 180
  if (!validLat || !validLon) throw new ApiError('invalid-request', 'Invalid coordinates')

  const params = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    timezone: 'auto',
    forecast_days: '7',
    current: CURRENT_FIELDS.join(','),
    hourly: HOURLY_FIELDS.join(','),
    daily: DAILY_FIELDS.join(','),
  })
  const data = await fetchJson(`${FORECAST_URL}?${params}`, forecastResponseSchema, { signal })
  return toForecast(data)
}
