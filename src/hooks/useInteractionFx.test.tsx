import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useInteractionFx } from './useInteractionFx'

function Harness() {
  useInteractionFx()
  return (
    <div>
      <button className="fx">Press</button>
      <button className="fx" disabled>
        Off
      </button>
      <div className="tilt" data-testid="tile">
        <span data-testid="inside">inside</span>
      </div>
    </div>
  )
}

function stubMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: reduce,
    addEventListener() {},
    removeEventListener() {},
  }))
}

function pointer(
  type: string,
  target: Element,
  init: MouseEventInit & { pointerType?: string } = {},
) {
  const event = new MouseEvent(type, { bubbles: true, ...init })
  if (init.pointerType) Object.defineProperty(event, 'pointerType', { value: init.pointerType })
  target.dispatchEvent(event)
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0)
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {})
})
afterEach(() => vi.unstubAllGlobals())

describe('ripple', () => {
  it('spreads from the exact point you press and removes itself afterwards', () => {
    stubMotion(false)
    render(<Harness />)
    const button = screen.getByRole('button', { name: 'Press' })
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      top: 20,
      width: 100,
      height: 40,
    } as DOMRect)

    pointer('pointerdown', button, { clientX: 60, clientY: 35 })
    const ripple = button.querySelector<HTMLElement>('.fx-ripple')!
    expect(ripple).not.toBeNull()
    expect(ripple.style.getPropertyValue('--rx')).toBe('50px')
    expect(ripple.style.getPropertyValue('--ry')).toBe('15px')
    expect(ripple).toHaveAttribute('aria-hidden', 'true')

    fireEvent.animationEnd(ripple)
    expect(button.querySelector('.fx-ripple')).toBeNull()
  })

  it('does not ripple on a disabled control', () => {
    stubMotion(false)
    render(<Harness />)
    const off = screen.getByRole('button', { name: 'Off' })
    pointer('pointerdown', off, { clientX: 5, clientY: 5 })
    expect(off.querySelector('.fx-ripple')).toBeNull()
  })

  it('does nothing for people who prefer reduced motion', () => {
    stubMotion(true)
    render(<Harness />)
    const button = screen.getByRole('button', { name: 'Press' })
    pointer('pointerdown', button, { clientX: 5, clientY: 5 })
    expect(button.querySelector('.fx-ripple')).toBeNull()
  })
})

describe('tilt', () => {
  function setup() {
    stubMotion(false)
    render(<Harness />)
    const tile = screen.getByTestId('tile')
    vi.spyOn(tile, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 200,
      height: 100,
    } as DOMRect)
    return tile
  }

  it('leans toward the pointer and lights the glass under it', () => {
    const tile = setup()
    pointer('pointermove', tile, { clientX: 200, clientY: 0, pointerType: 'mouse' }) // top-right corner
    expect(parseFloat(tile.style.getPropertyValue('--ty'))).toBeGreaterThan(0)
    expect(parseFloat(tile.style.getPropertyValue('--tx'))).toBeGreaterThan(0)
    expect(tile.style.getPropertyValue('--mx')).toBe('200px')
    expect(tile.style.getPropertyValue('--my')).toBe('0px')
    expect(tile).toHaveAttribute('data-active')

    pointer('pointermove', tile, { clientX: 0, clientY: 100, pointerType: 'mouse' }) // bottom-left
    expect(parseFloat(tile.style.getPropertyValue('--ty'))).toBeLessThan(0)
    expect(parseFloat(tile.style.getPropertyValue('--tx'))).toBeLessThan(0)
  })

  it('never tilts further than its limit, and stays level at the centre', () => {
    const tile = setup()
    pointer('pointermove', tile, { clientX: 100, clientY: 50, pointerType: 'mouse' })
    expect(parseFloat(tile.style.getPropertyValue('--ty'))).toBeCloseTo(0)
    pointer('pointermove', tile, { clientX: 200, clientY: 0, pointerType: 'mouse' })
    expect(Math.abs(parseFloat(tile.style.getPropertyValue('--ty')))).toBeLessThanOrEqual(7)
    expect(Math.abs(parseFloat(tile.style.getPropertyValue('--tx')))).toBeLessThanOrEqual(5)
  })

  it('only lights the glass (no tilt) for touch', () => {
    const tile = setup()
    pointer('pointermove', tile, { clientX: 150, clientY: 25, pointerType: 'touch' })
    expect(tile.style.getPropertyValue('--mx')).toBe('150px')
    expect(tile.style.getPropertyValue('--ty')).toBe('')
  })

  it('levels out when the pointer leaves, but not when it only moves to a child', () => {
    const tile = setup()
    pointer('pointermove', tile, { clientX: 200, clientY: 0, pointerType: 'mouse' })
    const inside = screen.getByTestId('inside')

    const toChild = new MouseEvent('pointerout', { bubbles: true, relatedTarget: inside })
    tile.dispatchEvent(toChild)
    expect(tile).toHaveAttribute('data-active')

    tile.dispatchEvent(
      new MouseEvent('pointerout', { bubbles: true, relatedTarget: document.body }),
    )
    expect(tile).not.toHaveAttribute('data-active')
    expect(tile.style.getPropertyValue('--ty')).toBe('')
    expect(tile.style.getPropertyValue('--tx')).toBe('')
  })

  it('does nothing under reduced motion', () => {
    stubMotion(true)
    render(<Harness />)
    const tile = screen.getByTestId('tile')
    pointer('pointermove', tile, { clientX: 100, clientY: 50 })
    expect(tile).not.toHaveAttribute('data-active')
  })
})

describe('cleanup', () => {
  it('stops listening when the app unmounts', () => {
    stubMotion(false)
    const { unmount } = render(<Harness />)
    unmount()
    document.body.insertAdjacentHTML('beforeend', '<button class="fx" id="late">late</button>')
    const late = document.getElementById('late')!
    pointer('pointerdown', late, { clientX: 1, clientY: 1 })
    expect(late.querySelector('.fx-ripple')).toBeNull()
    late.remove()
  })
})
