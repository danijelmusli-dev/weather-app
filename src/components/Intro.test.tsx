import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Intro } from './Intro'

describe('Intro', () => {
  it.each(['playing', 'done'] as const)('shows the title and the byline while %s', (phase) => {
    const { container } = render(<Intro phase={phase} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Weather App' })).toBeInTheDocument()
    expect(screen.getByText('Built by Danijel Musli')).toBeInTheDocument()
    expect(container.querySelector('.intro')).toHaveAttribute('data-phase', phase)
  })
})
