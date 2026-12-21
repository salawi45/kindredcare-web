import type { components } from '@/api/schema'

export type Violation = components['schemas']['ViolationResponse']

/** One API call, described but not sent. `Answer` is the type of a successful answer. */
export interface ApiRequest<Answer> {
  method: 'GET' | 'POST' | 'PATCH'
  /** Always relative: the SPA and the API share one origin (D-025, D-051). */
  path: `/api/${string}`
  body?: object
  /** 'file' when the answer is a file's bytes and not JSON. */
  as?: 'file'
  /** Carries the answer's type only. Never set. */
  answer?: Answer
}

/** Failures a screen has to deal with itself. */
export type Failure =
  | { kind: 'invalid'; violations: Violation[] }
  | { kind: 'forbidden' }
  | { kind: 'not-found' }
  | { kind: 'no-connection' }
  | { kind: 'unexpected' }

/** Failures that change who may see what. The session handles them, never a screen. */
export type SessionFailure =
  | { kind: 'not-signed-in' }
  | { kind: 'password-change-required' }

export type Result<Answer, F = Failure> =
  | { ok: true; data: Answer }
  | { ok: false; failure: F }

/** After this long without an answer, the API counts as unreachable. */
const REQUEST_TIMEOUT_MS = 20_000

/** The API's wording for a forced password change (D-044). See the contract's 403s. */
const PASSWORD_CHANGE_REQUIRED = 'Password change required.'

/**
 * The only place that talks to the API.
 *
 * Never throws and never logs. What it returns on failure says what kind of failure it
 * was, and nothing about the response except the API's own validation messages.
 */
export async function send<Answer>(
  request: ApiRequest<Answer>,
  signal?: AbortSignal,
): Promise<Result<Answer, Failure | SessionFailure>> {
  const controller = new AbortController()
  const abort = () => controller.abort()
  const timeout = setTimeout(abort, REQUEST_TIMEOUT_MS)
  signal?.addEventListener('abort', abort)
  if (signal?.aborted) abort()

  try {
    const response = await fetch(request.path, {
      method: request.method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(request.body && { 'Content-Type': 'application/json' }),
      },
      body: request.body && JSON.stringify(request.body),
      signal: controller.signal,
    })
    if (request.as === 'file' && response.ok) {
      return { ok: true, data: (await response.blob()) as Answer }
    }
    const text = await response.text()

    return read<Answer>(response, text)
  } catch {
    return { ok: false, failure: { kind: 'no-connection' } }
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', abort)
  }
}

function read<Answer>(
  response: Response,
  text: string,
): Result<Answer, Failure | SessionFailure> {
  if (response.status === 204) {
    return { ok: true, data: undefined as Answer }
  }

  const body = parse(text)
  if (response.ok) {
    return body === undefined
      ? { ok: false, failure: { kind: 'unexpected' } }
      : { ok: true, data: body as Answer }
  }

  return { ok: false, failure: failureOf(response.status, body) }
}

function failureOf(status: number, body: unknown): Failure | SessionFailure {
  if (status === 401) return { kind: 'not-signed-in' }
  if (status === 403) {
    return property(body, 'error') === PASSWORD_CHANGE_REQUIRED
      ? { kind: 'password-change-required' }
      : { kind: 'forbidden' }
  }
  if (status === 404) return { kind: 'not-found' }

  const violations = property(body, 'violations')
  if (status === 422 && Array.isArray(violations)) {
    return { kind: 'invalid', violations: violations as Violation[] }
  }

  // Every API error is JSON. A server error that is not comes from the proxy in front,
  // which means the API itself could not be reached.
  if (status >= 500 && body === undefined) return { kind: 'no-connection' }

  return { kind: 'unexpected' }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function property(body: unknown, name: string): unknown {
  return typeof body === 'object' && body !== null
    ? (body as Record<string, unknown>)[name]
    : undefined
}
