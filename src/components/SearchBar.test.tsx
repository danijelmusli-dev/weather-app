import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { zagreb, zagrebSerbia } from '../test/msw/fixtures'
import { server } from '../test/msw/server'
import { SearchBar } from './SearchBar'

const ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search'

function mockResults(results: unknown[]) {
  server.use(http.get(ENDPOINT, () => HttpResponse.json({ results })))
}

describe('SearchBar', () => {
  it('shows disambiguated options and selects with the mouse', async () => {
    mockResults([zagreb, zagrebSerbia])
    const onSelect = vi.fn()
    const user = userEvent.setup()
    render(<SearchBar onSelect={onSelect} />)

    await user.type(screen.getByRole('combobox'), 'Zagreb')
    const options = await screen.findAllByRole('option')
    expect(options).toHaveLength(2)
    expect(options[0]).toHaveTextContent('Zagreb, Grad Zagreb, Croatia')
    expect(options[1]).toHaveTextContent('Zagreb, Central Serbia, Serbia')

    await user.click(options[1])
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: zagrebSerbia.id }))
    expect(screen.getByRole('combobox')).toHaveValue('Zagreb, Central Serbia, Serbia')
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })

  it('supports keyboard: arrows, Enter, Escape', async () => {
    mockResults([zagreb, zagrebSerbia])
    const onSelect = vi.fn()
    const user = userEvent.setup()
    render(<SearchBar onSelect={onSelect} />)
    const input = screen.getByRole('combobox')

    await user.type(input, 'Zagreb')
    await screen.findAllByRole('option')
    expect(input).toHaveAttribute('aria-expanded', 'true')

    await user.keyboard('{ArrowDown}{ArrowDown}')
    const options = screen.getAllByRole('option')
    expect(options[1]).toHaveAttribute('aria-selected', 'true')
    expect(input).toHaveAttribute('aria-activedescendant', options[1].id)

    await user.keyboard('{ArrowUp}{Enter}')
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: zagreb.id }))

    await user.type(input, '{Backspace}')
    await screen.findAllByRole('option')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })

  it('does not search for a single character', async () => {
    let calls = 0
    server.use(
      http.get(ENDPOINT, () => {
        calls++
        return HttpResponse.json({ results: [zagreb] })
      }),
    )
    const user = userEvent.setup()
    render(<SearchBar onSelect={vi.fn()} />)
    await user.type(screen.getByRole('combobox'), 'Z')
    await new Promise((r) => setTimeout(r, 450))
    expect(calls).toBe(0)
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    server.use(http.get(ENDPOINT, () => HttpResponse.json({})))
    const user = userEvent.setup()
    render(<SearchBar onSelect={vi.fn()} />)
    await user.type(screen.getByRole('combobox'), 'qqqqqq')
    expect(await screen.findByText('No places found.')).toBeInTheDocument()
  })

  it('shows a friendly error and never leaks internals', async () => {
    server.use(http.get(ENDPOINT, () => new HttpResponse(null, { status: 500 })))
    const user = userEvent.setup()
    render(<SearchBar onSelect={vi.fn()} />)
    await user.type(screen.getByRole('combobox'), 'Zagreb')
    expect(await screen.findByText('Could not load places. Try again.')).toBeInTheDocument()
    expect(screen.queryByText(/500/)).not.toBeInTheDocument()
  })

  it('renders hostile place names as plain text, not HTML', async () => {
    mockResults([{ ...zagreb, name: '<img src=x onerror=alert(1)>', admin1: undefined }])
    const user = userEvent.setup()
    const { container } = render(<SearchBar onSelect={vi.fn()} />)
    await user.type(screen.getByRole('combobox'), 'img')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1))
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByRole('option')).toHaveTextContent('<img src=x onerror=alert(1)>')
  })
})

describe('SearchBar after selection', () => {
  it('does not search for the selected label or show "No places found" on refocus', async () => {
    const queries: string[] = []
    server.use(
      http.get(ENDPOINT, ({ request }) => {
        const name = new URL(request.url).searchParams.get('name') ?? ''
        queries.push(name)
        return HttpResponse.json(name === 'Zagreb' ? { results: [zagreb] } : {})
      }),
    )
    const user = userEvent.setup()
    render(<SearchBar onSelect={vi.fn()} />)
    const input = screen.getByRole('combobox')

    await user.type(input, 'Zagreb')
    await user.click(await screen.findByRole('option'))
    await new Promise((r) => setTimeout(r, 450))
    await user.click(document.body)
    await user.click(input)
    await new Promise((r) => setTimeout(r, 450))

    expect(queries).toEqual(['Zagreb'])
    expect(screen.queryByText('No places found.')).not.toBeInTheDocument()
  })

  it('searches again once the user edits the selected text', async () => {
    mockResults([zagreb])
    const user = userEvent.setup()
    render(<SearchBar onSelect={vi.fn()} />)
    const input = screen.getByRole('combobox')
    await user.type(input, 'Zagreb')
    await user.click(await screen.findByRole('option'))
    await user.clear(input)
    await user.type(input, 'Zagreb')
    expect(await screen.findByRole('option')).toBeInTheDocument()
  })
})
