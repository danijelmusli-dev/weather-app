import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { SKIES } from './lib/sky'
import { zagreb, zagrebSerbia } from './test/msw/fixtures'
import { makeForecastResponse } from './test/msw/forecastFixture'
import { server } from './test/msw/server'

const main = () => document.querySelector('main') as HTMLElement
const themeColor = () => document.querySelector('meta[name="theme-color"]')?.getAttribute('content')

beforeEach(() => {
  document.head.insertAdjacentHTML('beforeend', '<meta name="theme-color" content="#000000">')
  return () => document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove())
})

function mockWeather(byLatitude: (lat: string) => Parameters<typeof makeForecastResponse>[0]) {
  server.use(
    http.get('https://geocoding-api.open-meteo.com/v1/search', () =>
      HttpResponse.json({ results: [zagreb, zagrebSerbia] }),
    ),
    http.get('https://api.open-meteo.com/v1/forecast', ({ request }) => {
      const lat = new URL(request.url).searchParams.get('latitude') ?? ''
      return HttpResponse.json(makeForecastResponse(byLatitude(lat)))
    }),
  )
}

async function pick(user: ReturnType<typeof userEvent.setup>, index: number) {
  const input = screen.getByRole('combobox')
  await user.clear(input)
  await user.type(input, 'Zagreb')
  await user.click((await screen.findAllByRole('option'))[index])
}

describe('the sky follows the weather', () => {
  it('starts as the dusk idle sky', () => {
    render(<App />)
    expect(main()).toHaveAttribute('data-sky', 'idle')
    expect(main().style.getPropertyValue('--sky-top')).toBe(SKIES.idle.top)
  })

  it('switches sky, CSS variables and the browser theme colour when the weather loads', async () => {
    mockWeather(() => ({ weather_code: 63, is_day: 0 })) // rain at night
    const user = userEvent.setup()
    render(<App />)
    await pick(user, 0)
    await screen.findByLabelText('Temperature')

    expect(main()).toHaveAttribute('data-sky', 'rain-night')
    expect(main().style.getPropertyValue('--sky-top')).toBe(SKIES['rain-night'].top)
    expect(main().style.getPropertyValue('--glass-alpha')).toBe(String(SKIES['rain-night'].alpha))
    expect(document.querySelectorAll('.sky-drop').length).toBeGreaterThan(0)
    expect(themeColor()).toBe(SKIES['rain-night'].top)
  })

  it('keeps the previous sky while the next place is loading instead of flashing back to idle', async () => {
    mockWeather((lat) =>
      lat.startsWith('45') ? { weather_code: 0, is_day: 1 } : { weather_code: 73, is_day: 0 },
    )
    const user = userEvent.setup()
    render(<App />)
    await pick(user, 0)
    await screen.findByLabelText('Temperature')
    expect(main()).toHaveAttribute('data-sky', 'clear-day')

    await pick(user, 1)
    expect(main()).not.toHaveAttribute('data-sky', 'idle')
    expect(await screen.findByRole('heading', { name: /Central Serbia/ })).toBeInTheDocument()
    expect(main()).toHaveAttribute('data-sky', 'snow-night')
    expect(themeColor()).toBe(SKIES['snow-night'].top)
  })

  it('puts the sun glow on a real arc position for daytime', async () => {
    mockWeather(() => ({ weather_code: 0, is_day: 1, time: '2026-10-14T12:45' }))
    const user = userEvent.setup()
    render(<App />)
    await pick(user, 0)
    await screen.findByLabelText('Temperature')
    const left = parseFloat(main().style.getPropertyValue('--glow-x'))
    const top = parseFloat(main().style.getPropertyValue('--glow-y'))
    expect(left).toBeGreaterThan(40)
    expect(left).toBeLessThan(60) // near solar noon: middle of the sky
    expect(top).toBeLessThan(40) // and at its highest
  })
})
