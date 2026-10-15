import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import App from '../App'
import { zagreb, zagrebSerbia } from '../test/msw/fixtures'
import { makeForecastResponse } from '../test/msw/forecastFixture'
import { server } from '../test/msw/server'
import { RecentSearches } from './RecentSearches'

describe('RecentSearches', () => {
  it('renders nothing when empty', () => {
    const { container } = render(
      <RecentSearches places={[]} onSelect={vi.fn()} onClear={vi.fn()} />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('lists places, selects one and clears', async () => {
    const onSelect = vi.fn()
    const onClear = vi.fn()
    const user = userEvent.setup()
    render(<RecentSearches places={[zagreb, zagrebSerbia]} onSelect={onSelect} onClear={onClear} />)
    const list = within(screen.getByRole('region', { name: 'Recent' }))
    // a label, one pill per place, and Clear
    expect(list.getAllByRole('listitem')).toHaveLength(4)
    expect(list.getAllByRole('button')).toHaveLength(3)
    await user.click(list.getByRole('button', { name: /Central Serbia/ }))
    expect(onSelect).toHaveBeenCalledWith(zagrebSerbia)
    await user.click(list.getByRole('button', { name: 'Clear' }))
    expect(onClear).toHaveBeenCalled()
  })

  it('renders hostile names as text', () => {
    const evil = { ...zagreb, name: '<img src=x onerror=alert(1)>' }
    const { container } = render(
      <RecentSearches places={[evil]} onSelect={vi.fn()} onClear={vi.fn()} />,
    )
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByRole('button', { name: /<img src=x/ })).toBeInTheDocument()
  })
})

describe('recent searches in the app', () => {
  function mockApis() {
    server.use(
      http.get('https://geocoding-api.open-meteo.com/v1/search', () =>
        HttpResponse.json({ results: [zagreb, zagrebSerbia] }),
      ),
      http.get('https://api.open-meteo.com/v1/forecast', ({ request }) => {
        const lat = new URL(request.url).searchParams.get('latitude') ?? ''
        return HttpResponse.json(
          makeForecastResponse({ temperature_2m: lat.startsWith('45') ? 13 : 4 }),
        )
      }),
    )
  }

  async function pick(user: ReturnType<typeof userEvent.setup>, index: number) {
    const input = screen.getByRole('combobox')
    await user.clear(input)
    await user.type(input, 'Zagreb')
    await user.click((await screen.findAllByRole('option'))[index])
  }

  it('records picks, persists across reloads, re-selects and clears', async () => {
    mockApis()
    const user = userEvent.setup()
    const { unmount } = render(<App />)
    expect(screen.queryByRole('region', { name: 'Recent' })).not.toBeInTheDocument()

    await pick(user, 0)
    await pick(user, 1)
    let recent = within(await screen.findByRole('region', { name: 'Recent' }))
    let buttons = recent.getAllByRole('button').filter((b) => b.textContent !== 'Clear')
    expect(buttons[0]).toHaveTextContent('Central Serbia') // newest first
    expect(buttons[1]).toHaveTextContent('Grad Zagreb')

    unmount()
    render(<App />)
    recent = within(screen.getByRole('region', { name: 'Recent' }))
    expect(recent.getAllByRole('button').filter((b) => b.textContent !== 'Clear')).toHaveLength(2)

    // choosing a recent place loads it, fills the search box and moves it to the top
    await user.click(recent.getByRole('button', { name: /Grad Zagreb/ }))
    expect(await screen.findByLabelText('Temperature')).toHaveTextContent('13°')
    expect(screen.getByRole('combobox')).toHaveValue('Zagreb, Grad Zagreb, Croatia')
    buttons = within(screen.getByRole('region', { name: 'Recent' }))
      .getAllByRole('button')
      .filter((b) => b.textContent !== 'Clear')
    expect(buttons).toHaveLength(2)
    expect(buttons[0]).toHaveTextContent('Grad Zagreb')

    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.queryByRole('region', { name: 'Recent' })).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('weather-card:recent-places') ?? 'null')).toEqual([])
  })

  it('re-selecting the same recent place after typing something else resets the input', async () => {
    mockApis()
    const user = userEvent.setup()
    render(<App />)
    await pick(user, 0)
    await screen.findByLabelText('Temperature')
    await user.clear(screen.getByRole('combobox'))
    await user.type(screen.getByRole('combobox'), 'Par')
    await user.click(screen.getByRole('button', { name: /Grad Zagreb/ }))
    expect(screen.getByRole('combobox')).toHaveValue('Zagreb, Grad Zagreb, Croatia')
  })

  it('drops tampered storage instead of rendering it', () => {
    localStorage.setItem(
      'weather-card:recent-places',
      JSON.stringify([{ ...zagreb, latitude: 9999, name: '<script>alert(1)</script>' }]),
    )
    render(<App />)
    expect(screen.queryByRole('region', { name: 'Recent' })).not.toBeInTheDocument()
    expect(localStorage.getItem('weather-card:recent-places')).toBeNull()
  })

  it('keeps working when storage is unavailable', async () => {
    mockApis()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    const user = userEvent.setup()
    render(<App />)
    await pick(user, 0)
    expect(await screen.findByLabelText('Temperature')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Recent' })).toBeInTheDocument() // in-memory fallback
  })
})
