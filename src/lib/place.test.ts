import { describe, expect, it } from 'vitest'
import { zagreb } from '../test/msw/fixtures'
import { placeLabel } from './place'

describe('placeLabel', () => {
  it('joins name, region and country', () => {
    expect(placeLabel(zagreb)).toBe('Zagreb, Grad Zagreb, Croatia')
  })
  it('drops missing and duplicate parts', () => {
    expect(placeLabel({ ...zagreb, admin1: 'Zagreb' })).toBe('Zagreb, Croatia')
    expect(placeLabel({ ...zagreb, admin1: undefined, country: undefined })).toBe('Zagreb')
  })
})
