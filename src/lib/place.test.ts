import { describe, expect, it } from 'vitest'
import { zagreb } from '../test/msw/fixtures'
import { flagEmoji, placeLabel } from './place'

describe('placeLabel', () => {
  it('joins name, region and country', () => {
    expect(placeLabel(zagreb)).toBe('Zagreb, Grad Zagreb, Croatia')
  })
  it('drops missing and duplicate parts', () => {
    expect(placeLabel({ ...zagreb, admin1: 'Zagreb' })).toBe('Zagreb, Croatia')
    expect(placeLabel({ ...zagreb, admin1: undefined, country: undefined })).toBe('Zagreb')
  })
})

describe('flagEmoji', () => {
  it('converts country codes', () => {
    expect(flagEmoji('HR')).toBe('\u{1F1ED}\u{1F1F7}')
    expect(flagEmoji('hr')).toBe('\u{1F1ED}\u{1F1F7}')
  })
  it('returns empty for invalid input', () => {
    expect(flagEmoji(undefined)).toBe('')
    expect(flagEmoji('<script>')).toBe('')
  })
})
