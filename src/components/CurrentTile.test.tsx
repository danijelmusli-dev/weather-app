import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/http'
import { toForecast } from '../api/forecast'
import type { WeatherResult } from '../hooks/useWeather'
import type { WeatherTarget } from '../lib/place'
import { makeForecastResponse } from '../test/msw/forecastFixture'
import { CurrentTile } from './CurrentTile'

const target: WeatherTarget = {
  label: 'Zagreb, City of Zagreb, Croatia',
  latitude: 45.8,
  longitude: 16,
}
const retry = vi.fn()
const forecast = (over: Parameters<typeof makeForecastResponse>[0] = {}) =>
  toForecast(makeForecastResponse(over))

const success = (over: Parameters<typeof makeForecastResponse>[0] = {}): WeatherResult => ({
  status: 'success',
  forecast: forecast(over),
  error: null,
  retry,
})

describe('CurrentTile', () => {
  it('welcomes you before a place is chosen', () => {
    render(
      <CurrentTile
        target={null}
        units="metric"
        weather={{ status: 'idle', forecast: null, error: null, retry }}
      />,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Where to?' })).toBeInTheDocument()
    expect(
      screen.getByText(/search for a city, town or village to see its weather/i),
    ).toBeInTheDocument()
  })

  it('shows the place, local time, temperature, condition and today’s range', () => {
    render(<CurrentTile target={target} units="metric" weather={success()} />)
    expect(screen.getByRole('heading', { level: 2, name: target.label })).toBeInTheDocument()
    expect(screen.getByText('Wed, 14 Oct · 20:15 local time (Europe/Zagreb)')).toBeInTheDocument()
    expect(screen.getByLabelText('Temperature')).toHaveTextContent('13°')
    expect(screen.getByText('Partly cloudy')).toBeInTheDocument()
    expect(screen.getByText('H 17° · L 7°')).toBeInTheDocument()
  })

  it('rolls the number in when it changes, but the text is always the final value', () => {
    const { rerender } = render(<CurrentTile target={target} units="metric" weather={success()} />)
    const before = screen.getByLabelText('Temperature')
    expect(before).toHaveClass('roll')
    rerender(<CurrentTile target={target} units="imperial" weather={success()} />)
    const after = screen.getByLabelText('Temperature')
    expect(after).toHaveTextContent('56°')
    expect(after).not.toBe(before) // keyed by the value: a new element replays the roll
  })

  it('shows negative temperatures without a stray minus zero', () => {
    render(
      <CurrentTile target={target} units="metric" weather={success({ temperature_2m: -12.4 })} />,
    )
    expect(screen.getByLabelText('Temperature')).toHaveTextContent('-12°')
  })

  it('falls back gracefully for an unknown weather code', () => {
    render(<CurrentTile target={target} units="metric" weather={success({ weather_code: 42 })} />)
    expect(screen.getByText('Unknown conditions')).toBeInTheDocument()
  })

  it('has an accessible loading state', () => {
    render(
      <CurrentTile
        target={target}
        units="metric"
        weather={{ status: 'loading', forecast: null, error: null, retry }}
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Loading weather for Zagreb')
  })

  it.each([
    ['rate-limit', /too many requests/i],
    ['timeout', /took too long/i],
    ['network', /could not reach/i],
    ['http', /could not load the weather for this place/i],
    ['invalid-response', /could not load the weather for this place/i],
  ] as const)('explains a %s failure in plain words and offers to retry', async (kind, text) => {
    const onRetry = vi.fn()
    render(
      <CurrentTile
        target={target}
        units="metric"
        weather={{
          status: 'error',
          forecast: null,
          error: new ApiError(kind, 'internal detail 500'),
          retry: onRetry,
        }}
      />,
    )
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(text)
    expect(alert).not.toHaveTextContent(/500|internal detail/)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})
