import { useRef, useState, type FormEvent } from 'react'
import type { Account, Credentials } from '@/api/authentication'
import type { Failure, Result, SessionFailure } from '@/api/client'
import { FailureNotice } from '@/components/FailureNotice'
import { FormField } from '@/components/FormField'
import { ErrorNotice, Notice } from '@/components/Notice'
import { PageHeading } from '@/components/PageHeading'
import { Button } from '@/components/ui/button'
import { formCardClassName } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EntryScreen } from '@/features/authentication/EntryScreen'
import { PasswordInput } from '@/features/authentication/PasswordInput'
import { useSubmit } from '@/hooks/useSubmit'

export type SignedOutReason = 'session-ended' | 'sign-out-unconfirmed'

const REASONS: Record<SignedOutReason, string> = {
  'session-ended': 'Your session ended. Please sign in again.',
  'sign-out-unconfirmed':
    "This screen is cleared, but KindredCare couldn't be reached to finish signing out. If you share this device, close the browser.",
}

interface SignInScreenProps {
  reason: SignedOutReason | null
  signIn: (credentials: Credentials) => Promise<Result<Account, Failure | SessionFailure>>
}

export function SignInScreen({ reason, signIn }: SignInScreenProps) {
  const passwordRef = useRef<HTMLInputElement>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [refused, setRefused] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [working, submit] = useSubmit()

  function trySignIn() {
    setRefused(false)
    setFailure(null)
    void submit(
      () => signIn({ email: email.trim(), password }),
      (result) => {
        if (result.ok) return 'leaving'
        if (result.failure.kind === 'not-signed-in') {
          setRefused(true)
          setPassword('')
          passwordRef.current?.focus()
        } else if (result.failure.kind === 'no-connection') {
          setFailure(result.failure)
        } else {
          setFailure({ kind: 'unexpected' })
        }
      },
    )
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    trySignIn()
  }

  return (
    <EntryScreen>
      <PageHeading title="Sign in" />
      {reason && !refused && !failure && <Notice>{REASONS[reason]}</Notice>}
      {refused && (
        <ErrorNotice>
          Email or password not recognized. After several tries, wait a minute and try again.
        </ErrorNotice>
      )}
      {failure && <FailureNotice failure={failure} onRetry={trySignIn} />}
      <form onSubmit={onSubmit} noValidate className={formCardClassName}>
        <FormField label="Email">
          {(control) => (
            <Input
              {...control}
              type="email"
              name="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          )}
        </FormField>
        <FormField label="Password">
          {(control) => (
            <PasswordInput
              {...control}
              ref={passwordRef}
              name="password"
              what="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
        </FormField>
        <Button type="submit" className="w-full" working={working && 'Signing in…'}>
          Sign in
        </Button>
      </form>
    </EntryScreen>
  )
}
