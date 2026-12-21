import { useEffect, useState } from 'react'
import type { ApiRequest, Result } from '@/api/client'
import { useSession } from '@/hooks/useSession'

export interface Load<Answer> {
  /** null while loading. */
  result: Result<Answer> | null
  retry: () => void
}

/**
 * Loads what a page shows. The answer lives in the page's own memory, so it goes away with
 * the page, and with the session at the latest. `result` is null while loading, and stays
 * null when there is nothing to ask for.
 */
export function useLoad<Answer>(request: ApiRequest<Answer> | null) {
  const { call } = useSession()
  const [attempt, setAttempt] = useState({ number: 0, quiet: false })
  const [answer, setAnswer] = useState<{
    key: string
    path: string
    result: Result<Answer>
  } | null>(null)
  const method = request?.method
  const path = request?.path
  const as = request?.as
  const key = `${attempt.number} ${path}`

  useEffect(() => {
    if (method === undefined || path === undefined) return
    let wanted = true
    void call<Answer>({ method, path, as }).then((result) => {
      if (wanted) setAnswer({ key, path, result })
    })

    return () => {
      wanted = false
    }
  }, [call, method, path, as, key])

  const current = answer?.key === key || (attempt.quiet && answer?.path === path)

  return {
    result: current && answer ? answer.result : null,
    retry: () => setAttempt({ number: attempt.number + 1, quiet: false }),
    /** Asks again after a change, and keeps showing the old answer until the new one is in. */
    refresh: () => setAttempt({ number: attempt.number + 1, quiet: true }),
    /** Shows a newer answer the API gave, for example to a change. */
    replace: (data: Answer) => {
      if (path !== undefined) setAnswer({ key, path, result: { ok: true, data } })
    },
  }
}

type Answers<Loads extends readonly Load<unknown>[]> = {
  -readonly [Index in keyof Loads]: Loads[Index] extends Load<infer Answer> ? Answer : never
}

/**
 * Several loads shown as one answer: null while any of them is loading, the first failure if
 * one failed. They are asked for side by side, so a tablet waits once.
 */
export function together<const Loads extends readonly Load<unknown>[]>(
  ...loads: Loads
): Load<Answers<Loads>> {
  const failed = loads.find(({ result }) => result?.ok === false)
  let result: Result<Answers<Loads>> | null = null
  if (failed?.result?.ok === false) {
    result = failed.result
  } else if (loads.every((load) => load.result !== null)) {
    const data = loads.map((load) => (load.result?.ok ? load.result.data : undefined))
    result = { ok: true, data: data as Answers<Loads> }
  }

  function retry() {
    for (const load of loads) if (load.result?.ok === false) load.retry()
  }

  return { result, retry }
}

/** A load that has nothing to ask for, for a part of a page that isn't shown. */
export function nothing<Answer>(answer: Answer): Load<Answer> {
  return { result: { ok: true, data: answer }, retry: () => {} }
}
