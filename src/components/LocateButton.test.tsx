import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import App from '../App'
import { mockGeolocation, PERMISSION_DENIED } from '../test/geolocation'
import { zagreb } from '../test/msw/fixtures'
import { makeForecastResponse } from '../test/msw/forecastFixture'
import { server } from '../test/msw/server'
import { LocateButton, LocationNotice } from './LocateButton'

describe('LocateButton', () => {
  it('is busy and disabled while locating', () => {
    render(<LocateButton status="locating" onClick={vi.fn()} />)
    const button = screen.getByRole('button')
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })
  it('shows a pulse ring only while it works', () => {
    const { rerender } = render(<LocateButton status="locating" onClick={vi.fn()} />)
    expect(screen.getByRole('button')).toHaveClass('pulse-ring')
    rerender(<LocateButton status="idle" onClick={vi.fn()} />)
    expect(screen.getByRole('button')).not.toHaveClass('pulse-ring')
    expect(screen.getByRole('button')).toBeEnabled()
  })
})

describe('LocationNotice', () => {
  it('announces each kind of location problem in plain words', () => {
    const { rerender } = render(<LocationNotice error="denied" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Location access was blocked')
    rerender(<LocationNotice error="timeout" />)
    expect(screen.getByRole('alert')).toHaveTextContent('took too long')
    rerender(<LocationNotice error="unavailable" />)
    expect(screen.getByRole('alert')).toHaveTextContent('could not be determined')
    rerender(<LocationNotice error="unsupported" />)
    expect(screen.getByRole('alert')).toHaveTextContent('does not support')
  })
  it('keeps an empty live region in the page so later changes are announced', () => {
    render(<LocationNotice error={null} />)
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
    expect(screen.getByRole('alert')).toHaveClass('sr-only')
  })
})

describe('use my location, in the app', () => {
  function mockForecast() {
    const requests: URL[] = []
    server.use(
      http.get('https://api.open-meteo.com/v1/forecast', ({ request }) => {
        requests.push(new URL(request.url))
        return HttpResponse.json(makeForecastResponse({ temperature_2m: 7 }))
      }),
    )
    return requests
  }

  function mockSearch() {
    server.use(
      http.get('https://geocoding-api.open-meteo.com/v1/search', () =>
        HttpResponse.json({ results: [zagreb] }),
      ),
    )
  }

  it('is hidden when the browser has no geolocation', () => {
    render(<App />)
    expect(screen.queryByRole('button', { name: /current location/i })).not.toBeInTheDocument()
  })

  it('loads weather for rounded coordinates, labels it Current location and stores nothing', async () => {
    mockGeolocation((ok) => ok({ coords: { latitude: 45.814437, longitude: 15.977981 } }))
    const requests = mockForecast()
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Use my current location' }))
    expect(await screen.findByRole('heading', { name: 'Current location' })).toBeInTheDocument()
    expect(screen.getByLabelText('Temperature')).toHaveTextContent('7°')
    expect(requests[0].searchParams.get('latitude')).toBe('45.8100')
    expect(requests[0].searchParams.get('longitude')).toBe('15.9800')

    expect(screen.queryByRole('region', { name: 'Recent' })).not.toBeInTheDocument()
    expect(localStorage.length).toBe(0)
  })

  it('clears the search box when a location replaces a searched place', async () => {
    mockGeolocation((ok) => ok({ coords: { latitude: 10, longitude: 20 } }))
    mockForecast()
    mockSearch()
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByRole('combobox'), 'Zagreb')
    await user.click(await screen.findByRole('option'))
    expect(screen.getByRole('combobox')).toHaveValue('Zagreb, Grad Zagreb, Croatia')

    await user.click(screen.getByRole('button', { name: 'Use my current location' }))
    expect(await screen.findByRole('heading', { name: 'Current location' })).toBeInTheDocument()
    expect(screen.getByRole('combobox')).toHaveValue('')
  })

  it('explains a denied permission and keeps search usable', async () => {
    mockGeolocation((_ok, fail) => fail({ code: PERMISSION_DENIED, message: 'denied' }))
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Use my current location' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Location access was blocked')
    expect(screen.getByRole('combobox')).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Use my current location' })).toBeEnabled()
  })

  it('a place chosen while locating wins over the late location fix', async () => {
    let deliver: (() => void) | undefined
    mockGeolocation((ok) => {
      deliver = () => ok({ coords: { latitude: 10, longitude: 20 } })
    })
    mockForecast()
    mockSearch()
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Use my current location' }))
    await user.type(screen.getByRole('combobox'), 'Zagreb')
    await user.click(await screen.findByRole('option'))
    expect(await screen.findByRole('heading', { name: /Zagreb, Grad Zagreb/ })).toBeInTheDocument()

    deliver?.()
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.getByRole('heading', { name: /Zagreb, Grad Zagreb/ })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Current location' })).not.toBeInTheDocument()
  })
})
