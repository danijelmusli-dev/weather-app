import { useCallback, useState } from 'react'
import type { z } from 'zod'
import { readStored, writeStored } from '../lib/storage'

/** useState that survives reloads. Falls back to in-memory state if storage is unavailable. */
export function usePersistentState<T>(key: string, schema: z.ZodType<T>, fallback: T) {
  const [value, setValue] = useState<T>(() => readStored(key, schema, fallback))

  const update = useCallback(
    (next: T) => {
      setValue(next)
      writeStored(key, next)
    },
    [key],
  )

  return [value, update] as const
}
