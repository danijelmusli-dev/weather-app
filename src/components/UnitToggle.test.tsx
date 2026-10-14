import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import App from '../App'
import { zagreb } from '../test/msw/fixtures'
import { makeForecastResponse } from '../test/msw/forecastFixture'
import { server } from '../test/msw/server'
import { UnitToggle } from './UnitToggle'

describe('UnitToggle', () => {
  it('reflects the current unit with aria-pressed and reports changes', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<UnitToggle units="metric" onChange={onChange} />)
    expect(screen.getByRole('button', { name: /°C/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /°F/ })).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByRole('button', { name: /°F/ }))
    expect(onChange).toHaveBeenCalledWith('imperial')
  })

  it('accessible names contain the visible text (WCAG 2.5.3)', () => {
    render(<UnitToggle units="metric" onChange={vi.fn()} />)
    for (const button of screen.getAllByRole('button')) {
      expect(button.getAttribute('aria-label')).toContain(button.textContent)
    }
  })
})

describe('units in the app', () => {
  function mockApis(forecastCalls: { count: number }) {
    server.use(
      http.get('https://geocoding-api.open-meteo.com/v1/search', () =>
        HttpResponse.json({ results: [zagreb] }),
      ),
      http.get('https://api.open-meteo.com/v1/forecast', () => {
        forecastCalls.count++
        return HttpResponse.json(makeForecastResponse())
      }),
    )
  }

  async function loadZagreb(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByRole('combobox'), 'Zagreb')
    await user.click(await screen.findByRole('option'))
    await screen.findByLabelText('Temperature')
  }

  it('converts every value without refetching, and persists across reloads', async () => {
    const calls = { count: 0 }
    mockApis(calls)
    const user = userEvent.setup()
    const { unmount } = render(<App />)
    await loadZagreb(user)

    expect(screen.getByLabelText('Temperature')).toHaveTextContent('13°')
    expect(screen.getByText('Wind').nextSibling).toHaveTextContent('3 km/h N')
    expect(screen.getByText('Precipitation').nextSibling).toHaveTextContent('0 mm')

    await user.click(screen.getByRole('button', { name: /°F/ }))
    expect(screen.getByLabelText('Temperature')).toHaveTextContent('56°')
    expect(screen.getByText('Feels like').nextSibling).toHaveTextContent('54°')
    expect(screen.getByText('H 62° · L 44°')).toBeInTheDocument()
    expect(screen.getByText('Wind').nextSibling).toHaveTextContent('2 mph N')
    expect(screen.getByText('Precipitation').nextSibling).toHaveTextContent('0.00 in')
    expect(calls.count).toBe(1)

    unmount()
    render(<App />)
    expect(screen.getByRole('button', { name: /°F/ })).toHaveAttribute('aria-pressed', 'true')
    await loadZagreb(user)
    expect(screen.getByLabelText('Temperature')).toHaveTextContent('56°')
  })

  it('falls back to metric when the stored unit is corrupt', () => {
    localStorage.setItem('weather-card:units', '"<script>alert(1)</script>"')
    render(<App />)
    expect(screen.getByRole('button', { name: /°C/ })).toHaveAttribute('aria-pressed', 'true')
  })
})
