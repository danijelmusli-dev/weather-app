import { describe, expect, it } from 'vitest'
import { zagreb, zagrebSerbia } from '../test/msw/fixtures'
import type { Place } from './schemas'
import { addRecent, MAX_RECENT, recentPlacesSchema } from './recents'

const place = (id: number) => ({ ...zagreb, id, name: `Place ${id}` })

describe('addRecent', () => {
  it('puts the newest place first', () => {
    expect(addRecent([place(1)], place(2)).map((p) => p.id)).toEqual([2, 1])
  })
  it('moves an existing place to the top instead of duplicating it', () => {
    expect(addRecent([place(1), place(2), place(3)], place(2)).map((p) => p.id)).toEqual([2, 1, 3])
  })
  it('keeps same-named places that are different places', () => {
    expect(addRecent([zagreb], zagrebSerbia)).toHaveLength(2)
  })
  it(`caps the list at ${MAX_RECENT}, dropping the oldest`, () => {
    let list: Place[] = []
    for (let id = 1; id <= 8; id++) list = addRecent(list, place(id))
    expect(list.map((p) => p.id)).toEqual([8, 7, 6, 5, 4])
  })
  it('does not mutate the input list', () => {
    const list = [place(1)]
    addRecent(list, place(2))
    expect(list).toHaveLength(1)
  })
})

describe('recentPlacesSchema', () => {
  it('rejects lists longer than the cap and out-of-range coordinates', () => {
    expect(recentPlacesSchema.safeParse([1, 2, 3, 4, 5, 6].map(place)).success).toBe(false)
    expect(recentPlacesSchema.safeParse([{ ...zagreb, latitude: 500 }]).success).toBe(false)
  })
})
