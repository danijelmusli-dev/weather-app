import type { z } from 'zod'

const PREFIX = 'weather-card:'
const MAX_LENGTH = 20_000

/**
 * localStorage access that can never throw into the UI and never trusts what it
 * reads: values are size-capped and validated with a zod schema, and anything
 * corrupted or tampered with is discarded in favour of the fallback.
 */
export function readStored<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (raw === null) return fallback
    if (raw.length <= MAX_LENGTH) {
      const parsed = schema.safeParse(JSON.parse(raw))
      if (parsed.success) return parsed.data
    }
    localStorage.removeItem(PREFIX + key)
  } catch {
    removeStored(key)
  }
  return fallback
}

/** Returns false when the value could not be persisted (disabled storage, quota, too large). */
export function writeStored(key: string, value: unknown): boolean {
  try {
    const raw = JSON.stringify(value)
    if (raw.length > MAX_LENGTH) return false
    localStorage.setItem(PREFIX + key, raw)
    return true
  } catch {
    return false
  }
}

export function removeStored(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key)
  } catch {
    // storage unavailable: nothing to clean up
  }
}
