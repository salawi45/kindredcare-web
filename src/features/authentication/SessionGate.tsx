import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getMe, login, logout, type Account, type Credentials } from '@/api/authentication'
import { send, type Failure } from '@/api/client'
import type { FrameNotice } from '@/components/AppFrame'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { PageHeading } from '@/components/PageHeading'
import { EntryScreen } from '@/features/authentication/EntryScreen'
import { LiveSession } from '@/features/authentication/LiveSession'
import { SessionScope } from '@/features/authentication/SessionScope'
import { SignInScreen, type SignedOutReason } from '@/features/authentication/SignInScreen'
import { useOtherTabs } from '@/features/authentication/useOtherTabs'

type GateState =
  | { name: 'opening' }
  | { name: 'unreachable'; failure: Failure }
  | { name: 'signed-out'; reason: SignedOutReason | null }
  | { name: 'signed-in'; scope: SessionScope; account: Account }
  | { name: 'signing-out' }

/**
 * Decides what may be on the screen: the app, the password change, or sign-in. The address
 * never changes for it, so after signing in the person lands on the page first asked for.
 *
 * `children` is the app. It is only mounted while someone is signed in, and mounted anew
 * for every session, so nothing one person loaded outlives their session.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [state, setState] = useState<GateState>({ name: 'opening' })
  // The object itself, so that opening again while opening asks the API again.
  const opening = state.name === 'opening' ? state : null
  const changedWhileSigningOut = useRef(false)

  const tellOtherTabs = useOtherTabs(() => {
    if (state.name === 'signing-out') {
      // The screen is already clear. Who is signed in is asked once logout is answered.
      changedWhileSigningOut.current = true
      return
    }
    if (state.name === 'signed-in') state.scope.end()
    setState({ name: 'opening' })
  })

  useEffect(() => {
    if (!opening) return
    const controller = new AbortController()
    const startedAt = Date.now()

    void send(getMe(), controller.signal).then((result) => {
      if (controller.signal.aborted) return
      if (result.ok) {
        setState(signedIn(result.data, startedAt))
      } else if (result.failure.kind === 'not-signed-in') {
        setState({ name: 'signed-out', reason: null })
      } else if (result.failure.kind === 'no-connection') {
        setState({ name: 'unreachable', failure: result.failure })
      } else {
        setState({ name: 'unreachable', failure: { kind: 'unexpected' } })
      }
    })

    return () => controller.abort()
  }, [opening])

  async function signIn(credentials: Credentials) {
    const startedAt = Date.now()
    const result = await send(login(credentials))
    if (result.ok) {
      tellOtherTabs()
      setState(signedIn(result.data, startedAt))
    }

    return result
  }

  const endSession = useCallback((scope: SessionScope) => {
    if (scope.ended) return
    scope.end()
    setState((current) =>
      shows(current, scope) ? { name: 'signed-out', reason: 'session-ended' } : current,
    )
  }, [])

  const updateAccount = useCallback(
    (scope: SessionScope, change: (account: Account) => Account) => {
      setState((current) => {
        return shows(current, scope)
          ? { ...current, account: change(current.account) }
          : current
      })
    },
    [],
  )

  const replacePerson = useCallback((scope: SessionScope, account: Account) => {
    scope.end()
    setState((current) =>
      shows(current, scope) ? signedIn(account, scope.lastAnsweredAt) : current,
    )
  }, [])

  async function signOut(scope: SessionScope) {
    scope.end()
    // Clears the screen at once, but offers sign-in only after the answer: a late answer
    // to this call could otherwise end the next person's session.
    changedWhileSigningOut.current = false
    setState({ name: 'signing-out' })
    // The next person starts at the beginning, not on the page this one was reading.
    void navigate('/', { replace: true })

    const result = await send(logout())
    if (result.ok || result.failure.kind !== 'no-connection') tellOtherTabs()
    if (changedWhileSigningOut.current) {
      setState({ name: 'opening' })
      return
    }
    const done = result.ok || result.failure.kind === 'not-signed-in'
    setState({ name: 'signed-out', reason: done ? null : 'sign-out-unconfirmed' })
  }

  switch (state.name) {
    case 'opening':
      return (
        <EntryScreen>
          <Loading />
        </EntryScreen>
      )
    case 'signing-out':
      return (
        <EntryScreen>
          <Loading>Signing out…</Loading>
        </EntryScreen>
      )
    case 'unreachable':
      return (
        <EntryScreen>
          <PageHeading title="KindredCare can't be opened" />
          <FailureNotice
            failure={state.failure}
            onRetry={() => setState({ name: 'opening' })}
          />
        </EntryScreen>
      )
    case 'signed-out':
      return <SignInScreen reason={state.reason} signIn={signIn} />
    case 'signed-in': {
      const { scope, account } = state
      return (
        <LiveSession
          key={scope.id}
          scope={scope}
          account={account}
          onEnd={endSession}
          onAccountChange={updateAccount}
          onPersonChange={replacePerson}
          onSignOut={() => void signOut(scope)}
          onPasswordChanged={() => {
            updateAccount(scope, (current) => ({ ...current, mustChangePassword: false }))
            if (pathname === '/change-password') {
              const state: FrameNotice = { passwordChangedBy: account.id }
              void navigate('/locations', { replace: true, state })
            }
          }}
        >
          {children}
        </LiveSession>
      )
    }
  }
}

function signedIn(account: Account, startedAt: number): GateState {
  return { name: 'signed-in', scope: new SessionScope(startedAt), account }
}

/**
 * Whether this session is the one on the screen. A sign-in answered late can have replaced
 * it, and an older session must never end or change a newer one.
 */
function shows(
  state: GateState,
  scope: SessionScope,
): state is Extract<GateState, { name: 'signed-in' }> {
  return state.name === 'signed-in' && state.scope === scope
}
