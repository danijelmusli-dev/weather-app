import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Intro } from './Intro'

// three.js needs a GPU; the sky has its own test of the cloud-cover curve.
vi.mock('./IntroSky', () => ({
  default: ({ active }: { active: boolean }) => (
    <canvas className="intro-sky" data-active={active} />
  ),
}))

describe('Intro', () => {
  it('shows the title and the byline over a live sky while it plays', async () => {
    const { container } = render(<Intro phase="playing" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Weather App' })).toBeInTheDocument()
    expect(screen.getByText('Built by Danijel Musli')).toBeInTheDocument()
    await vi.waitFor(() =>
      expect(container.querySelector('.intro-sky')).toHaveAttribute('data-active', 'true'),
    )
  })

  it('tells the sky to fade out once it is done, keeping the title', async () => {
    const { container } = render(<Intro phase="done" />)
    await vi.waitFor(() =>
      expect(container.querySelector('.intro-sky')).toHaveAttribute('data-active', 'false'),
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Weather App' })).toBeInTheDocument()
  })
})
