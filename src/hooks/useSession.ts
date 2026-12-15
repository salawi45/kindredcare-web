import { createContext, useContext } from 'react'
import type { Account } from '@/api/authentication'
import type { ApiRequest, Result } from '@/api/client'

export interface Session {
  account: Account
  isAdministrator: boolean
  /**
   * Sends a request for this session. If the session ends before the answer arrives, the
   * promise never settles, so an old answer can never reach a screen. The same goes for an
   * answer that ends the session or forces a password change. Stable for the whole session.
   */
  call: <Answer>(request: ApiRequest<Answer>) => Promise<Result<Answer>>
  signOut: () => void
  /** To be called once the API has accepted a new password. */
  passwordChanged: () => void
}

export const SessionContext = createContext<Session | null>(null)

/** The signed-in session. Only for components shown to someone who is signed in. */
export function useSession(): Session {
  const session = useContext(SessionContext)
  if (session === null) {
    throw new Error('useSession needs a signed-in session.')
  }

  return session
}
