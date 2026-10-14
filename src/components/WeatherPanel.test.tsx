import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { makeForecastResponse } from '../test/msw/forecastFixture'
import { placeTarget, type WeatherTarget } from '../lib/place'
import { zagreb } from '../test/msw/fixtures'
import { server } from '../test/msw/server'
import { useWeather } from '../hooks/useWeather'
import type { Units } from '../lib/units'
import { WeatherPanel } from './WeatherPanel'

const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast'

function Harness({ target, units = 'metric' }: { target: WeatherTarget | null; units?: Units }) {
  const weather = useWeather(target)
  return <WeatherPanel target={target} units={units} weather={weather} />
}

describe('WeatherPanel', () => {
  it('prompts to search when no place is selected', () => {
    render(<Harness target={null} />)
    expect(screen.getByText(/search for a city, town or village/i)).toBeInTheDocument()
  })

  it('shows an accessible loading state, then the weather', async () => {
    server.use(http.get(FORECAST_ENDPOINT, () => HttpResponse.json(makeForecastResponse())))
    render(<Harness target={placeTarget(zagreb)} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading weather for Zagreb')

    expect(
      await screen.findByRole('heading', { name: 'Zagreb, Grad Zagreb, Croatia' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Temperature')).toHaveTextContent('13°')
    expect(screen.getByText('Partly cloudy')).toBeInTheDocument()
    expect(
      screen.getByText(/Wed, 14 Oct · 20:15 local time \(Europe\/Zagreb\)/),
    ).toBeInTheDocument()
    expect(screen.getByText('H 17° · L 7°')).toBeInTheDocument()
    expect(screen.getByText('Feels like').nextSibling).toHaveTextContent('12°')
    expect(screen.getByText('Humidity').nextSibling).toHaveTextContent('71%')
    expect(screen.getByText('Wind').nextSibling).toHaveTextContent('3 km/h N')
    expect(screen.getByText('Sunrise').nextSibling).toHaveTextContent('07:11')
    expect(screen.getByText('Sunset').nextSibling).toHaveTextContent('18:12')
  })

  it('renders 24 hourly entries starting with "Now" and 7 daily rows', async () => {
    server.use(http.get(FORECAST_ENDPOINT, () => HttpResponse.json(makeForecastResponse())))
    render(<Harness target={placeTarget(zagreb)} />)
    const hourly = await screen.findByRole('region', { name: 'Next 24 hours' })
    const hours = within(hourly).getAllByRole('listitem')
    expect(hours).toHaveLength(24)
    expect(hours[0]).toHaveAccessibleName(/^Now, /)
    expect(hours[1]).toHaveAccessibleName(/^21:00, /)

    const daily = screen.getByRole('region', { name: '7-day forecast' })
    const days = within(daily).getAllByRole('listitem')
    expect(days).toHaveLength(7)
    expect(days[0]).toHaveTextContent('Today')
    expect(days[1]).toHaveTextContent('Thu')
    expect(days[6]).toHaveTextContent('–') // null precipitation probability
  })

  it('shows a friendly error and recovers with "Try again"', async () => {
    let fail = true
    server.use(
      http.get(FORECAST_ENDPOINT, () =>
        fail ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(makeForecastResponse()),
      ),
    )
    const user = userEvent.setup()
    render(<Harness target={placeTarget(zagreb)} />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Could not load the weather for this place.')
    expect(alert).not.toHaveTextContent('500')

    fail = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByLabelText('Temperature')).toBeInTheDocument()
  })

  it('shows a distinct message for rate limiting', async () => {
    server.use(http.get(FORECAST_ENDPOINT, () => new HttpResponse(null, { status: 429 })))
    render(<Harness target={placeTarget(zagreb)} />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/too many requests/i)
  })

  it('shows an error when the payload is malformed', async () => {
    server.use(http.get(FORECAST_ENDPOINT, () => HttpResponse.json({ hello: 'world' })))
    render(<Harness target={placeTarget(zagreb)} />)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('renders an unknown weather code without crashing', async () => {
    server.use(
      http.get(FORECAST_ENDPOINT, () =>
        HttpResponse.json(makeForecastResponse({ weather_code: 42 })),
      ),
    )
    render(<Harness target={placeTarget(zagreb)} />)
    expect(await screen.findByText('Unknown conditions')).toBeInTheDocument()
  })

  it('shows negative temperatures correctly', async () => {
    server.use(
      http.get(FORECAST_ENDPOINT, () =>
        HttpResponse.json(
          makeForecastResponse({ temperature_2m: -12.4, apparent_temperature: -18.7 }),
        ),
      ),
    )
    render(<Harness target={placeTarget(zagreb)} />)
    expect(await screen.findByLabelText('Temperature')).toHaveTextContent('-12°')
    expect(screen.getByText('Feels like').nextSibling).toHaveTextContent('-19°')
  })
})

describe('WeatherPanel polar edge cases', () => {
  it('shows a dash instead of 00:00 when the sun does not rise or set', async () => {
    const data = makeForecastResponse()
    data.daily.sunrise = data.daily.time.map((d) => d + 'T00:00')
    data.daily.sunset = data.daily.sunrise
    server.use(http.get(FORECAST_ENDPOINT, () => HttpResponse.json(data)))
    render(<Harness target={placeTarget(zagreb)} />)
    await screen.findByLabelText('Temperature')
    expect(screen.getByText('Sunrise').nextSibling).toHaveTextContent('–')
    expect(screen.getByText('Sunset').nextSibling).toHaveTextContent('–')
  })

  it('tolerates null sunrise/sunset from the API', async () => {
    const data = makeForecastResponse()
    data.daily.sunrise = data.daily.sunrise.map(() => null)
    data.daily.sunset = data.daily.sunset.map(() => null)
    server.use(http.get(FORECAST_ENDPOINT, () => HttpResponse.json(data)))
    render(<Harness target={placeTarget(zagreb)} />)
    expect(await screen.findByLabelText('Temperature')).toBeInTheDocument()
    expect(screen.getByText('Sunrise').nextSibling).toHaveTextContent('–')
  })
})

describe('WeatherPanel keyboard access', () => {
  it('makes the horizontally scrolling hourly strip keyboard-focusable and named', async () => {
    server.use(http.get(FORECAST_ENDPOINT, () => HttpResponse.json(makeForecastResponse())))
    render(<Harness target={placeTarget(zagreb)} />)
    const strip = await screen.findByRole('group', { name: /hourly forecast/i })
    expect(strip).toHaveAttribute('tabindex', '0')
    strip.focus()
    expect(strip).toHaveFocus()
  })
})
