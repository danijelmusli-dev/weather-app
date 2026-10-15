import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { zagreb, zagrebSerbia } from './test/msw/fixtures'
import { makeForecastResponse } from './test/msw/forecastFixture'
import { server } from './test/msw/server'

const main = () => document.querySelector('main') as HTMLElement
const themeColor = () => document.querySelector('meta[name="theme-color"]')?.getAttribute('content')
const cssVar = (name: string) => main().style.getPropertyValue(name)

beforeEach(() => {
  document.head.insertAdjacentHTML('beforeend', '<meta name="theme-color" content="#000000">')
  return () => document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove())
})

type Overrides = Record<string, number | string | undefined>

function mockWeather(byLatitude: (lat: string) => Overrides, delayMs = 0) {
  server.use(
    http.get('https://geocoding-api.open-meteo.com/v1/search', () =>
      HttpResponse.json({ results: [zagreb, zagrebSerbia] }),
    ),
    http.get('https://api.open-meteo.com/v1/forecast', async ({ request }) => {
      const lat = new URL(request.url).searchParams.get('latitude') ?? ''
      if (delayMs && !lat.startsWith('45')) await delay(delayMs)
      return HttpResponse.json(
        makeForecastResponse(byLatitude(lat) as Parameters<typeof makeForecastResponse>[0]),
      )
    }),
  )
}

async function pick(user: ReturnType<typeof userEvent.setup>, index = 0) {
  const input = screen.getByRole('combobox')
  await user.clear(input)
  await user.type(input, 'Zagreb')
  await user.click((await screen.findAllByRole('option'))[index])
  await screen.findByLabelText('Temperature')
}

describe('the screen follows the weather', () => {
  it('starts as a calm, pleasant, sunny day', () => {
    render(<App />)
    expect(main()).toHaveAttribute('data-sky', 'clear.pleasant.day.calm')
    expect(cssVar('--sky-top')).toMatch(/^#/)
    expect(document.querySelector('canvas.sky-canvas')).not.toBeNull()
  })

  it.each([
    [
      'nice weather is the pleasant blue sky',
      { weather_code: 0, temperature_2m: 22, relative_humidity_2m: 55 },
      'clear.pleasant.day.calm',
    ],
    [
      'sunny and dry turns green',
      { weather_code: 0, temperature_2m: 24, relative_humidity_2m: 28 },
      'clear.dry.day.calm',
    ],
    [
      'heat has its own sky',
      { weather_code: 0, temperature_2m: 35, relative_humidity_2m: 20 },
      'clear.hot.day.calm',
    ],
    [
      'frost has its own sky',
      { weather_code: 0, temperature_2m: -4, relative_humidity_2m: 50 },
      'clear.frosty.day.calm',
    ],
    ['rain at night', { weather_code: 63, is_day: 0 }, 'rain.steady.night.calm'],
    ['heavy rain', { weather_code: 65 }, 'rain.heavy.day.calm'],
    ['snow', { weather_code: 73, temperature_2m: -2 }, 'snow.steady.day.calm'],
    ['thunder', { weather_code: 95 }, 'storm.thunder.day.calm'],
    [
      'wind greys and dims any weather',
      { weather_code: 3, wind_speed_10m: 45 },
      'overcast.gray.day.windy',
    ],
    [
      'a gale',
      { weather_code: 0, relative_humidity_2m: 60, wind_speed_10m: 70 },
      'clear.pleasant.day.gale',
    ],
  ])('%s', async (_name, current, key) => {
    mockWeather(() => ({ is_day: 1, temperature_2m: 15, relative_humidity_2m: 60, ...current }))
    const user = userEvent.setup()
    render(<App />)
    await pick(user)
    expect(main()).toHaveAttribute('data-sky', key)
  })

  it('writes the solved palette, ink and glass to CSS variables and the browser theme colour', async () => {
    mockWeather(() => ({ weather_code: 63, is_day: 0 }))
    const user = userEvent.setup()
    render(<App />)
    await pick(user)
    expect(cssVar('--sky-top')).toMatch(/^#[0-9a-f]{6}$/)
    expect(cssVar('--ink')).toBe('#ffffff') // dark rainy night: light ink
    expect(cssVar('--ink-inverse')).toBe('#0b1726')
    expect(Number(cssVar('--glass-alpha'))).toBeGreaterThan(0)
    expect(Number(cssVar('--glass-alpha'))).toBeLessThanOrEqual(0.45)
    expect(themeColor()).toBe(cssVar('--sky-top'))
  })

  it('keeps white ink on a bright sky', async () => {
    mockWeather(() => ({
      weather_code: 0,
      is_day: 1,
      temperature_2m: 22,
      relative_humidity_2m: 55,
    }))
    const user = userEvent.setup()
    render(<App />)
    await pick(user)
    expect(cssVar('--ink')).toBe('#ffffff')
    expect(cssVar('--ink-inverse')).toBe('#0b1726')
  })

  it('keeps the previous sky while the next place loads, then switches', async () => {
    mockWeather(
      (lat) =>
        lat.startsWith('45')
          ? { weather_code: 0, is_day: 1, relative_humidity_2m: 55 }
          : { weather_code: 73, is_day: 0 },
      400, // the second place answers slowly, so the loading window is real
    )
    const user = userEvent.setup()
    render(<App />)
    await pick(user, 0)
    expect(main().dataset.sky).toMatch(/^clear\./)

    const input = screen.getByRole('combobox')
    await user.clear(input)
    await user.type(input, 'Zagreb')
    await user.click((await screen.findAllByRole('option'))[1])
    expect(main().dataset.sky).toMatch(/^clear\./) // still the old sky while loading
    await waitFor(() => expect(main().dataset.sky).toMatch(/^snow..*.night./), { timeout: 3000 })
  })

  it('puts the sun glow on a real arc position for daytime, below the controls', async () => {
    mockWeather(() => ({
      weather_code: 0,
      is_day: 1,
      time: '2026-10-14T12:45',
    }))
    const user = userEvent.setup()
    render(<App />)
    await pick(user)
    const left = parseFloat(cssVar('--glow-x'))
    const top = parseFloat(cssVar('--glow-y'))
    expect(left).toBeGreaterThan(40)
    expect(left).toBeLessThan(60) // near solar noon: the middle of the sky
    expect(top).toBeLessThan(40)
    expect(top).toBeGreaterThanOrEqual(25) // never behind the control bar
  })

  it('has no glow for weather without a sun or moon', async () => {
    mockWeather(() => ({ weather_code: 63 }))
    const user = userEvent.setup()
    render(<App />)
    await pick(user)
    expect(cssVar('--glow-opacity')).toBe('0')
  })
})
