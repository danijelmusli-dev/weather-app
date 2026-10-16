import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import App from './App'
import { zagreb, zagrebSerbia } from './test/msw/fixtures'
import { makeForecastResponse } from './test/msw/forecastFixture'
import { server } from './test/msw/server'

describe('App', () => {
  it('renders the heading and the empty prompt', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Weather App' })).toBeInTheDocument()
    expect(screen.getByText(/search for a city, town or village to see/i)).toBeInTheDocument()
  })

  it('links to the author on GitHub from the footer, safely', () => {
    render(<App />)
    const link = screen.getByRole('link', { name: 'Danijel Musli on GitHub' })
    expect(link).toHaveAttribute('href', 'https://github.com/danijelmusli-dev')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('type -> pick a place -> weather card; picking another place reloads', async () => {
    const requestedLatitudes: string[] = []
    server.use(
      http.get('https://geocoding-api.open-meteo.com/v1/search', () =>
        HttpResponse.json({ results: [zagreb, zagrebSerbia] }),
      ),
      http.get('https://api.open-meteo.com/v1/forecast', ({ request }) => {
        const lat = new URL(request.url).searchParams.get('latitude') ?? ''
        requestedLatitudes.push(lat)
        return HttpResponse.json(
          makeForecastResponse({ temperature_2m: lat.startsWith('45') ? 13 : 4 }),
        )
      }),
    )
    const user = userEvent.setup()
    render(<App />)
    const input = screen.getByRole('combobox')

    await user.type(input, 'Zagreb')
    await user.click((await screen.findAllByRole('option'))[0])
    expect(await screen.findByLabelText('Temperature')).toHaveTextContent('13°')

    await user.clear(input)
    await user.type(input, 'Zagreb')
    await user.click((await screen.findAllByRole('option'))[1])
    expect(await screen.findByRole('heading', { name: /Central Serbia/ })).toBeInTheDocument()
    expect(screen.getByLabelText('Temperature')).toHaveTextContent('4°')
    expect(requestedLatitudes).toEqual(['45.8144', '44.5000'])
  })
})
