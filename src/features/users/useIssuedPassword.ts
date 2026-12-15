import { useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import type { User } from '@/api/users'

export interface IssuedPassword {
  user: User
  /** null once it may no longer be shown. */
  password: string | null
}

/**
 * Holds a temporary password for the one screen that shows it, and nowhere else: not in the
 * address, the navigation state or the browser's storage. It goes away with the screen.
 */
export function useIssuedPassword() {
  const [issued, setIssued] = useState<IssuedPassword | null>(null)
  const showing = issued !== null && issued.password !== null

  useEffect(() => {
    if (!showing) return
    // Browsers can freeze a page that is left, and show it again as it was on Back.
    function forget() {
      flushSync(() => setIssued((current) => current && { ...current, password: null }))
    }
    window.addEventListener('pagehide', forget)

    return () => window.removeEventListener('pagehide', forget)
  }, [showing])

  const issue = useCallback(
    (user: User, password: string) => setIssued({ user, password }),
    [],
  )
  const clear = useCallback(() => setIssued(null), [])

  return { issued, issue, clear }
}
