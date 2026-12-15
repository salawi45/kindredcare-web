import { useEffect, useState } from 'react'
import type { ApiRequest, Result } from '@/api/client'
import { useSession } from '@/hooks/useSession'

/**
 * Loads what a page shows. The answer lives in the page's own memory, so it goes away with
 * the page, and with the session at the latest. `result` is null while loading.
 */
export function useLoad<Answer>({ method, path }: ApiRequest<Answer>) {
  const { call } = useSession()
  const [attempt, setAttempt] = useState(0)
  const [answer, setAnswer] = useState<{ key: string; result: Result<Answer> } | null>(null)
  const key = `${attempt} ${path}`

  useEffect(() => {
    let wanted = true
    void call<Answer>({ method, path }).then((result) => {
      if (wanted) setAnswer({ key, result })
    })

    return () => {
      wanted = false
    }
  }, [call, method, path, key])

  return {
    result: answer?.key === key ? answer.result : null,
    retry: () => setAttempt(attempt + 1),
    /** Shows a newer answer the API gave, for example to a change. */
    replace: (data: Answer) => setAnswer({ key, result: { ok: true, data } }),
  }
}
