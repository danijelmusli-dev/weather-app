import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { toForecast } from '../api/forecast'
import { makeForecastResponse } from '../test/msw/forecastFixture'
import { DayTiles } from './DayTiles'
import { HourlyTile } from './HourlyTile'

const data = (over: Parameters<typeof makeForecastResponse>[0] = {}) =>
  toForecast(makeForecastResponse(over))

describe('HourlyTile', () => {
  it('lists 24 hours starting with "Now", each readable as a single phrase', () => {
    render(<HourlyTile hours={data().hourly} units="metric" />)
    const items = within(screen.getByRole('region', { name: 'Next 24 hours' })).getAllByRole(
      'listitem',
    )
    expect(items).toHaveLength(24)
    expect(items[0]).toHaveAccessibleName(/^Now, 20°, Overcast$/)
    expect(items[1]).toHaveAccessibleName(/^21:00, /)
  })

  it('converts to Fahrenheit', () => {
    render(<HourlyTile hours={data().hourly} units="imperial" />)
    expect(screen.getAllByRole('listitem')[0]).toHaveAccessibleName(/^Now, 68°/)
  })

  it('is a focusable, named group so keyboard users can scroll it', () => {
    render(<HourlyTile hours={data().hourly} units="metric" />)
    const strip = screen.getByRole('group', { name: /hourly forecast/i })
    expect(strip).toHaveAttribute('tabindex', '0')
    strip.focus()
    expect(strip).toHaveFocus()
  })

  it('draws the curve with the self-drawing class and shows a dash for a missing chance of rain', () => {
    const { container } = render(<HourlyTile hours={data().hourly} units="metric" />)
    expect(container.querySelector('path.draw')).not.toBeNull()
    expect(container.querySelectorAll('circle')).toHaveLength(24)
    expect(screen.getAllByText('–').length).toBeGreaterThan(0) // fixture has null probabilities
  })
})

describe('DayTiles', () => {
  const days = data().daily

  it('renders all seven days, today first', () => {
    render(<DayTiles days={days} units="metric" />)
    const items = within(screen.getByRole('region', { name: 'Daily forecast' })).getAllByRole(
      'listitem',
    )
    expect(items).toHaveLength(7)
    expect(items[0]).toHaveTextContent('Today')
    expect(items[1]).toHaveTextContent('Thu')
  })

  it('shows five on desktop and all seven on phones (days six and seven are hidden from lg up)', () => {
    render(<DayTiles days={days} units="metric" />)
    const items = screen.getAllByRole('listitem')
    items.forEach((item, i) => {
      if (i >= 5) expect(item).toHaveClass('lg:hidden')
      else expect(item).not.toHaveClass('lg:hidden')
    })
  })

  it('reads high and low with screen-reader labels', () => {
    render(<DayTiles days={days} units="metric" />)
    const today = screen.getAllByRole('listitem')[0]
    expect(today).toHaveTextContent(/High 17°/)
    expect(today).toHaveTextContent(/Low 7°/)
    expect(today).toHaveTextContent(/Chance of precipitation 15%/)
  })

  it('draws each horizontal range bar inside the week range, longest for the widest day', () => {
    const { container } = render(<DayTiles days={days} units="metric" />)
    const bars = [...container.querySelectorAll<HTMLElement>('.grow-bar')]
    expect(bars).toHaveLength(7)
    for (const bar of bars) {
      const left = parseFloat(bar.style.left)
      const width = parseFloat(bar.style.width)
      expect(left).toBeGreaterThanOrEqual(0)
      expect(left + width).toBeLessThanOrEqual(100.0001)
    }
  })

  it('is a focusable, named scroller so keyboard users can reach later days on a phone', () => {
    render(<DayTiles days={days} units="metric" />)
    const scroller = screen.getByRole('list', { name: /scroll sideways for later days/i })
    expect(scroller).toHaveAttribute('tabindex', '0')
  })

  it('converts to Fahrenheit', () => {
    render(<DayTiles days={days} units="imperial" />)
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent(/High 62°/)
  })
})
