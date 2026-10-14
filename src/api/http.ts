import type { z } from 'zod'

export type ApiErrorKind =
  'network' | 'timeout' | 'http' | 'rate-limit' | 'invalid-request' | 'invalid-response'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number

  constructor(kind: ApiErrorKind, message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

interface FetchJsonOptions {
  signal?: AbortSignal
  timeoutMs?: number
}

/**
 * GET + validate. Every response is parsed through a zod schema so malformed
 * or unexpected payloads never reach the UI. A caller-initiated abort is
 * re-thrown untouched (AbortError) so callers can ignore it.
 */
export async function fetchJson<S extends z.ZodType>(
  url: string,
  schema: S,
  { signal, timeoutMs = 8000 }: FetchJsonOptions = {},
): Promise<z.infer<S>> {
  const timeout = AbortSignal.timeout(timeoutMs)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout

  let response: Response
  try {
    response = await fetch(url, { signal: combined, headers: { Accept: 'application/json' } })
  } catch (error) {
    if (signal?.aborted) throw error
    if (timeout.aborted) throw new ApiError('timeout', 'Request timed out')
    throw new ApiError('network', 'Network request failed')
  }

  if (response.status === 429) throw new ApiError('rate-limit', 'Rate limited', 429)
  if (!response.ok)
    throw new ApiError('http', `Request failed (${response.status})`, response.status)

  let body: unknown
  try {
    body = await response.json()
  } catch (error) {
    if (signal?.aborted) throw error
    if (timeout.aborted) throw new ApiError('timeout', 'Request timed out')
    throw new ApiError('invalid-response', 'Response was not valid JSON')
  }

  const parsed = schema.safeParse(body)
  if (!parsed.success) throw new ApiError('invalid-response', 'Response failed validation')
  return parsed.data
}
