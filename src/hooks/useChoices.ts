import { useSearchParams } from 'react-router'

/**
 * What a page is showing, kept in its address so Back returns to it: ids, days and fixed
 * words only. Something a person typed never goes there (hard rule 3).
 */
export function useChoices() {
  const [params, setParams] = useSearchParams()

  /** An empty choice leaves the address. */
  function choose(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params)
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    setParams(next, { replace: true })
  }

  return { chosen: (name: string) => params.get(name), choose }
}
