import { describe, expect, it } from 'vitest'
import { isSearchable, MAX_QUERY_LENGTH, normalizeQuery } from './sanitize'

describe('normalizeQuery', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeQuery('  New    York \t City ')).toBe('New York City')
  })
  it('strips control characters', () => {
    expect(normalizeQuery('Zag\u0000re\u0007b\n')).toBe('Zag re b')
  })
  it('caps length without leaving trailing space', () => {
    const out = normalizeQuery('a'.repeat(99) + ' ' + 'b'.repeat(50))
    expect(out.length).toBeLessThanOrEqual(MAX_QUERY_LENGTH)
    expect(out.endsWith(' ')).toBe(false)
  })
  it('keeps diacritics and non-latin text', () => {
    expect(normalizeQuery('São Paulo')).toBe('São Paulo')
    expect(normalizeQuery('北京')).toBe('北京')
  })
  it('returns empty for whitespace-only input', () => {
    expect(normalizeQuery('   \n\t ')).toBe('')
  })
  it('does not alter markup (it is rendered as text, never as HTML)', () => {
    expect(normalizeQuery('<img src=x onerror=alert(1)>')).toBe('<img src=x onerror=alert(1)>')
  })
})

describe('isSearchable', () => {
  it('requires at least 2 characters', () => {
    expect(isSearchable('')).toBe(false)
    expect(isSearchable('a')).toBe(false)
    expect(isSearchable('ab')).toBe(true)
  })
})
