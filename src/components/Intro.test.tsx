import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Intro } from './Intro'

describe('Intro', () => {
  it('shows the title and the byline, with clouds while it plays', () => {
    const { container } = render(<Intro phase="playing" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Weather App' })).toBeInTheDocument()
    expect(screen.getByText('Built by Danijel Musli')).toBeInTheDocument()
    expect(container.querySelector('.intro-clouds')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('.intro-bank')).toHaveLength(2)
  })

  it('drops the clouds once it is done, keeping the title', () => {
    const { container } = render(<Intro phase="done" />)
    expect(container.querySelector('.intro-clouds')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Weather App' })).toBeInTheDocument()
  })
})
