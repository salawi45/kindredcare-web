import type { User } from '@/api/users'

/**
 * The sample API's side of a request: finding who answers, and answering the way the real
 * API does. Same statuses, same error bodies.
 */

type Json = Record<string, unknown>

export interface Call {
  /** Who is signed in. */
  account: User
  isAdministrator: boolean
  params: Record<string, string>
  query: URLSearchParams
  body: Json
}

/** What a handler returns is the answer. `undefined` answers 204. */
export type Handler = (call: Call) => unknown

/** Handlers by method and path, like `GET /api/residents/:id`. */
export type Routes = Record<string, Handler>

/** An answer that is not a plain 200. */
export class Reply {
  readonly status: number
  readonly body: unknown

  constructor(status: number, body?: unknown) {
    this.status = status
    this.body = body
  }
}

/** The content of a file, instead of JSON. */
export class FileContent {
  readonly type: string
  readonly text: string

  constructor(type: string, text: string) {
    this.type = type
    this.text = text
  }
}

/** Thrown by a handler to refuse a request. */
export class Refusal extends Error {
  readonly reply: Reply

  constructor(reply: Reply) {
    super('Refused.')
    this.reply = reply
  }
}

export const created = (body: unknown) => new Reply(201, body)
export const notFound = () => new Refusal(new Reply(404, { error: 'Not found.' }))
export const forbidden = () => new Refusal(new Reply(403, { error: 'Forbidden.' }))
export const invalid = (...problems: [field: string, message: string][]) =>
  new Refusal(
    new Reply(422, {
      error: 'Validation failed.',
      violations: problems.map(([field, message]) => ({ field, message })),
    }),
  )

/** The record, or a 404. */
export function found<T>(record: T | undefined | null): T {
  if (record === undefined || record === null) throw notFound()

  return record
}

export function administratorsOnly(handler: Handler): Handler {
  return (call) => {
    if (!call.isAdministrator) throw forbidden()

    return handler(call)
  }
}

interface CompiledRoute {
  method: string
  parts: string[]
  handler: Handler
}

export function compile(routes: Routes): CompiledRoute[] {
  return Object.entries(routes).map(([key, handler]) => {
    const [method, path] = key.split(' ')

    return { method, parts: path.split('/'), handler }
  })
}

/** The handler for a request. A fixed word in a path wins over an id in the same place. */
export function match(
  routes: CompiledRoute[],
  method: string,
  path: string,
): { handler: Handler; params: Record<string, string> } | null {
  const parts = path.split('/').map(decodeURIComponent)
  const candidates = routes
    .filter(
      (route) =>
        route.method === method &&
        route.parts.length === parts.length &&
        route.parts.every((part, index) => part.startsWith(':') || part === parts[index]),
    )
    .sort((a, b) => variables(a) - variables(b))
  const [route] = candidates
  if (!route) return null

  const params: Record<string, string> = {}
  route.parts.forEach((part, index) => {
    if (part.startsWith(':')) params[part.slice(1)] = parts[index]
  })

  return { handler: route.handler, params }
}

function variables({ parts }: CompiledRoute): number {
  return parts.filter((part) => part.startsWith(':')).length
}
