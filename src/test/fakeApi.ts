import { vi } from 'vitest'

interface SentRequest {
  method: string
  path: string
  body: unknown
  init: RequestInit
}

type Reply = Response | Promise<Response>
type Replies = Record<string, () => Reply>

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const noContent = () => new Response(null, { status: 204 })
export const notSignedIn = () => json(401, { error: 'Authentication required.' })
export const passwordChangeRequired = () => json(403, { error: 'Password change required.' })
export const noConnection = () => Promise.reject(new TypeError('Failed to fetch'))
export const violations = (...list: [field: string, message: string][]) =>
  json(422, {
    error: 'Validation failed.',
    violations: list.map(([field, message]) => ({ field, message })),
  })

/** An answer the test sends when it wants to. */
export function lateAnswer() {
  let answer!: (response: Response) => void
  const promise = new Promise<Response>((resolve) => {
    answer = resolve
  })
  return { reply: () => promise, answer }
}

/**
 * Replaces fetch. Replies are keyed by method and path, like 'GET /api/me', and can be
 * changed during a test with `on`. It ignores abort signals on purpose: the app must stay
 * safe even when an answer arrives for a request it gave up on.
 */
export function fakeApi(initial: Replies) {
  const replies = { ...initial }
  const sent: SentRequest[] = []

  vi.stubGlobal('fetch', (path: string, init: RequestInit) => {
    const method = init.method ?? 'GET'
    sent.push({
      method,
      path,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
      init,
    })
    const reply = replies[`${method} ${path}`]
    return reply ? Promise.resolve(reply()) : Promise.resolve(json(500, { error: 'No reply.' }))
  })

  return {
    sent,
    on: (key: string, reply: () => Reply) => {
      replies[key] = reply
    },
    /** The requests sent so far for one key. */
    to: (key: string) => sent.filter(({ method, path }) => `${method} ${path}` === key),
  }
}
