import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { INTRO } from '../lib/intro'
import { useIntro } from './useIntro'

let scrollTo: ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.useFakeTimers()
  scrollTo = vi.fn()
  vi.stubGlobal('scrollTo', scrollTo)
  const el = document.createElement('div')
  el.id = 'app'
  el.getBoundingClientRect = () => ({ top: 700 }) as DOMRect
  document.body.append(el)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.getElementById('app')?.remove()
})

describe('useIntro', () => {
  it('does nothing when the intro is off', () => {
    const { result } = renderHook(() => useIntro(false, 'app'))
    expect(result.current).toBe('done')
    act(() => vi.advanceTimersByTime(INTRO.scrollAt + INTRO.scroll + 100))
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('waits for the show, then scrolls slowly down to the app and finishes there', () => {
    const { result } = renderHook(() => useIntro(true, 'app'))
    expect(result.current).toBe('playing')
    act(() => vi.advanceTimersByTime(INTRO.scrollAt - 100))
    expect(scrollTo).toHaveBeenCalledTimes(1) // only the reset to the top
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)

    act(() => vi.advanceTimersByTime(100 + INTRO.scroll / 2))
    const [, midway] = scrollTo.mock.lastCall as [number, number]
    expect(midway).toBeGreaterThan(0)
    expect(midway).toBeLessThan(700)
    expect(result.current).toBe('playing')

    act(() => vi.advanceTimersByTime(INTRO.scroll))
    expect(scrollTo).toHaveBeenLastCalledWith(0, 700)
    expect(result.current).toBe('done')
  })

  it.each(['wheel', 'touchstart', 'pointerdown', 'keydown'])(
    'steps aside at once on %s',
    (type) => {
      const { result } = renderHook(() => useIntro(true, 'app'))
      act(() => vi.advanceTimersByTime(500))
      act(() => {
        window.dispatchEvent(new Event(type))
      })
      expect(result.current).toBe('done')
      const calls = scrollTo.mock.calls.length
      act(() => vi.advanceTimersByTime(INTRO.scrollAt + INTRO.scroll))
      expect(scrollTo).toHaveBeenCalledTimes(calls) // the scheduled scroll never starts
    },
  )

  it('hands scroll restoration back when it unmounts', () => {
    history.scrollRestoration = 'auto'
    const { unmount } = renderHook(() => useIntro(true, 'app'))
    expect(history.scrollRestoration).toBe('manual')
    unmount()
    expect(history.scrollRestoration).toBe('auto')
  })
})
