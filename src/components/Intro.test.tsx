import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Intro } from './Intro'

describe('Intro', () => {
  it('shows the title and the byline, with fog while it plays', () => {
    const { container } = render(<Intro phase="playing" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Weather App' })).toBeInTheDocument()
    expect(screen.getByText('Built by Danijel Musli')).toBeInTheDocument()
    expect(container.querySelector('.intro-fog')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('.intro-bank')).toHaveLength(2)
    expect(container.querySelectorAll('.intro-layer').length).toBeGreaterThanOrEqual(4)
  })

  it('draws a different fog on every visit', () => {
    const fogOf = () => {
      const { container, unmount } = render(<Intro phase="playing" />)
      const html = container.innerHTML
      unmount()
      return html
    }
    expect(fogOf()).not.toBe(fogOf())
  })

  it('drops the fog once it is done, keeping the title', () => {
    const { container } = render(<Intro phase="done" />)
    expect(container.querySelector('.intro-fog')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Weather App' })).toBeInTheDocument()
  })
})
