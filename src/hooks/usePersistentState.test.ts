import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { unitsSchema } from '../lib/units'
import { usePersistentState } from './usePersistentState'

describe('usePersistentState', () => {
  it('uses the fallback, then persists updates', () => {
    const { result, unmount } = renderHook(() => usePersistentState('units', unitsSchema, 'metric'))
    expect(result.current[0]).toBe('metric')
    act(() => result.current[1]('imperial'))
    expect(result.current[0]).toBe('imperial')
    unmount()

    const again = renderHook(() => usePersistentState('units', unitsSchema, 'metric'))
    expect(again.result.current[0]).toBe('imperial')
  })

  it('ignores an invalid stored value', () => {
    localStorage.setItem('weather-card:units', '"kelvin"')
    const { result } = renderHook(() => usePersistentState('units', unitsSchema, 'metric'))
    expect(result.current[0]).toBe('metric')
  })
})
