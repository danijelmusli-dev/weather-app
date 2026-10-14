import type { z } from 'zod'
import { API_ORIGINS } from './origins'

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

// Real payloads are ~25 KB; anything far beyond that is not what we asked for.
export const MAX_BODY_CHARS = 512_000

function isAllowedUrl(url: string): boolean {
  try {
    const { origin, protocol, username, password } = new URL(url)
    const credentialsInUrl = username !== '' || password !== ''
    return (
      protocol === 'https:' &&
      !credentialsInUrl &&
      (API_ORIGINS as readonly string[]).includes(origin)
    )
  } catch {
    return false
  }
}

/**
 * GET + validate. Requests only go to allowlisted origins, carry no credentials
 * or referrer and refuse redirects. Every response is size-capped and parsed
 * through a zod schema so malformed or unexpected payloads never reach the UI.
 * A caller-initiated abort is re-thrown untouched (AbortError) so callers can
 * ignore it.
 */
export async function fetchJson<S extends z.ZodType>(
  url: string,
  schema: S,
  { signal, timeoutMs = 8000 }: FetchJsonOptions = {},
): Promise<z.infer<S>> {
  if (!isAllowedUrl(url)) throw new ApiError('invalid-request', 'Request target not allowed')

  const timeout = AbortSignal.timeout(timeoutMs)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout

  /** Maps a failure that happened mid-request to the right error. */
  const interrupted = (error: unknown, fallback: ApiError): unknown => {
    if (signal?.aborted) return error
    if (timeout.aborted) return new ApiError('timeout', 'Request timed out')
    return fallback
  }

  let response: Response
  try {
    response = await fetch(url, {
      signal: combined,
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    })
  } catch (error) {
    throw interrupted(error, new ApiError('network', 'Network request failed'))
  }

  if (response.status === 429) throw new ApiError('rate-limit', 'Rate limited', 429)
  if (!response.ok)
    throw new ApiError('http', `Request failed (${response.status})`, response.status)

  const declaredLength = Number(response.headers.get('content-length'))
  if (declaredLength > MAX_BODY_CHARS) throw new ApiError('invalid-response', 'Response too large')

  let text: string
  try {
    text = await response.text()
  } catch (error) {
    throw interrupted(error, new ApiError('network', 'Network request failed'))
  }
  if (text.length > MAX_BODY_CHARS) throw new ApiError('invalid-response', 'Response too large')

  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw new ApiError('invalid-response', 'Response was not valid JSON')
  }

  const parsed = schema.safeParse(body)
  if (!parsed.success) throw new ApiError('invalid-response', 'Response failed validation')
  return parsed.data
}
