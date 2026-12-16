import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { Violation } from '@/api/client'
import { createUser, type Role, type User } from '@/api/users'
import { FailureNotice } from '@/components/FailureNotice'
import { FormField } from '@/components/FormField'
import { ErrorNotice, FormErrors } from '@/components/Notice'
import { Button, buttonVariants } from '@/components/ui/button'
import { formCardClassName } from '@/components/ui/card'
import { Choicebox } from '@/components/ui/choicebox'
import { Input } from '@/components/ui/input'
import { USER_MESSAGES } from '@/features/users/messages'
import { newTemporaryPassword } from '@/features/users/temporaryPassword'
import { useFormErrors } from '@/hooks/useFormErrors'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'
import { ROLE_LABELS } from '@/lib/roles'
import { cn } from '@/lib/utils'

const FIELDS = ['email', 'role'] as const

const ROLES = [
  {
    value: 'administrator',
    title: ROLE_LABELS.administrator,
    description: 'Manages users, locations and staff records.',
  },
  {
    value: 'agent',
    title: ROLE_LABELS.agent,
    description: "Everyday work. Sees locations but can't change them or manage users.",
  },
] as const

interface NewUserFormProps {
  /** Receives the user as the API answered it, and the password it accepted. */
  onAdded: (user: User, temporaryPassword: string) => void
}

export function NewUserForm({ onAdded }: NewUserFormProps) {
  const { call } = useSession()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role | null>(null)
  const { formRef, byField, general, failure, clear, showViolations, showFailure } =
    useFormErrors(FIELDS)
  const [working, submit] = useSubmit()

  function save() {
    const problems: Violation[] = []
    if (email.trim() === '') problems.push({ field: 'email', message: 'Enter an email.' })
    if (role === null) problems.push({ field: 'role', message: 'Choose a role.' })
    if (role === null || problems.length > 0) {
      showViolations(problems)
      return
    }

    clear()
    const temporaryPassword = newTemporaryPassword()
    void submit(
      () => call(createUser({ email: email.trim(), role, temporaryPassword })),
      (result) => {
        if (result.ok) {
          onAdded(result.data, temporaryPassword)
          return 'leaving'
        }
        showFailure(result.failure)
      },
    )
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    // Enter in a field also submits, and must not change anything while working.
    if (!working) save()
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className={cn(formCardClassName, 'max-w-2xl')}>
      <FormErrors messages={general} />
      <FormField
        label="Email"
        hint="Check it carefully. The email can't be changed later."
        error={byField.email}
      >
        {(control) => (
          <Input
            {...control}
            type="email"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        )}
      </FormField>
      <FormField label="Role" error={byField.role} group>
        {(control) => (
          <Choicebox {...control} options={ROLES} value={role} onValueChange={setRole} />
        )}
      </FormField>
      {failure?.kind === 'no-connection' ? (
        // No "Try again": the request may have arrived, and only the list can tell.
        <ErrorNotice>
          <p>
            Can't reach KindredCare. The user may already have been added. Check the list before
            trying again.
          </p>
          <Link to="/users" className={buttonVariants({ variant: 'outline', className: 'mt-3' })}>
            Go to the list
          </Link>
        </ErrorNotice>
      ) : (
        failure && <FailureNotice failure={failure} onRetry={save} messages={USER_MESSAGES} />
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" working={working && 'Saving…'}>
          Save
        </Button>
        <Link to="/users" replace className={buttonVariants({ variant: 'outline' })}>
          Cancel
        </Link>
      </div>
    </form>
  )
}
