import { useCallback, useMemo, type ReactNode } from 'react'
import { getMe, type Account } from '@/api/authentication'
import { send, type ApiRequest, type Result } from '@/api/client'
import { ForcedPasswordChange } from '@/features/authentication/ForcedPasswordChange'
import { IdleGuard } from '@/features/authentication/IdleGuard'
import type { SessionScope } from '@/features/authentication/SessionScope'
import { SessionContext, type Session } from '@/hooks/useSession'

interface LiveSessionProps {
  scope: SessionScope
  account: Account
  onEnd: (scope: SessionScope) => void
  onAccountChange: (scope: SessionScope, change: (account: Account) => Account) => void
  /** Another tab signed someone else in: this session is theirs from now on. */
  onPersonChange: (scope: SessionScope, account: Account) => void
  onSignOut: () => void
  onPasswordChanged: () => void
  children: ReactNode
}

const never = new Promise<never>(() => {})

/** Everything shown while one person is signed in, and the calls made for them. */
export function LiveSession({
  scope,
  account,
  onEnd,
  onAccountChange,
  onPersonChange,
  onSignOut,
  onPasswordChanged,
  children,
}: LiveSessionProps) {
  const call = useCallback(
    async <Answer,>(request: ApiRequest<Answer>): Promise<Result<Answer>> => {
      if (scope.ended) return never
      const startedAt = Date.now()
      const result = await send(request, scope.signal)
      if (scope.ended) return never

      if (result.ok) {
        scope.recordAnswer(startedAt)
        return result
      }

      const { failure } = result
      switch (failure.kind) {
        case 'not-signed-in':
          onEnd(scope)
          return never
        case 'password-change-required':
          scope.recordAnswer(startedAt)
          onAccountChange(scope, (current) => ({ ...current, mustChangePassword: true }))
          return never
        case 'no-connection':
          return { ok: false, failure }
        default:
          scope.recordAnswer(startedAt)
          return { ok: false, failure }
      }
    },
    [scope, onEnd, onAccountChange],
  )

  const staySignedIn = useCallback(async () => {
    const result = await call(getMe())
    if (result.ok && result.data.id !== account.id) {
      onPersonChange(scope, result.data)
    } else if (result.ok) {
      onAccountChange(scope, () => result.data)
    }

    return result
  }, [call, scope, account.id, onAccountChange, onPersonChange])

  const expire = useCallback(() => onEnd(scope), [onEnd, scope])

  const session = useMemo<Session>(
    () => ({
      account,
      isAdministrator: account.role === 'administrator',
      call,
      signOut: onSignOut,
      passwordChanged: onPasswordChanged,
    }),
    [account, call, onSignOut, onPasswordChanged],
  )

  return (
    <SessionContext value={session}>
      {account.mustChangePassword ? <ForcedPasswordChange /> : children}
      <IdleGuard
        // A forced password change leaves the question without an answer, so it starts anew.
        key={String(account.mustChangePassword)}
        scope={scope}
        staySignedIn={staySignedIn}
        onExpired={expire}
      />
    </SessionContext>
  )
}
