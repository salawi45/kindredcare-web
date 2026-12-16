import { useState, type FormEvent } from 'react'
import { changeOwnPassword } from '@/api/authentication'
import type { Violation } from '@/api/client'
import { FailureNotice } from '@/components/FailureNotice'
import { FormField } from '@/components/FormField'
import { FormErrors } from '@/components/Notice'
import { Button } from '@/components/ui/button'
import { formCardClassName } from '@/components/ui/card'
import { PasswordInput } from '@/features/authentication/PasswordInput'
import { useFormErrors } from '@/hooks/useFormErrors'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'
import { cn } from '@/lib/utils'

/** D-044. The other rules are the API's to check. */
const MIN_LENGTH = 15

const FIELDS = ['currentPassword', 'newPassword', 'repeatedPassword'] as const

export function ChangePasswordForm() {
  const { account, call, passwordChanged } = useSession()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [repeatedPassword, setRepeatedPassword] = useState('')
  const { formRef, byField, general, failure, clear, showViolations, showFailure } =
    useFormErrors(FIELDS)
  const [working, submit] = useSubmit()

  function save() {
    const problems: Violation[] = []
    // Counted in characters, as the API does, so an emoji is one.
    if ([...newPassword].length < MIN_LENGTH) {
      problems.push({
        field: 'newPassword',
        message: `The password must be at least ${MIN_LENGTH} characters.`,
      })
    }
    if (newPassword !== repeatedPassword) {
      problems.push({
        field: 'repeatedPassword',
        message: 'The two new passwords do not match.',
      })
    }
    if (problems.length > 0) {
      showViolations(problems)
      return
    }

    clear()
    void submit(
      () => call(changeOwnPassword({ currentPassword, newPassword })),
      (result) => {
        if (result.ok) {
          passwordChanged()
          return 'leaving'
        }
        showFailure(result.failure)
      },
    )
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    save()
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className={cn(formCardClassName, 'max-w-lg')}>
      <FormErrors messages={general} />
      {/* Tells a password manager which account the new password belongs to. */}
      <input type="text" autoComplete="username" value={account.email} readOnly hidden />
      <FormField label="Current password" error={byField.currentPassword}>
        {(control) => (
          <PasswordInput
            {...control}
            what="current password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
        )}
      </FormField>
      <FormField
        label="New password"
        hint={`At least ${MIN_LENGTH} characters. You can use any characters. It can't be a password known from a data breach.`}
        error={byField.newPassword}
      >
        {(control) => (
          <PasswordInput
            {...control}
            what="new password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
        )}
      </FormField>
      <FormField label="New password again" error={byField.repeatedPassword}>
        {(control) => (
          <PasswordInput
            {...control}
            what="new password again"
            autoComplete="new-password"
            value={repeatedPassword}
            onChange={(event) => setRepeatedPassword(event.target.value)}
          />
        )}
      </FormField>
      {failure && <FailureNotice failure={failure} onRetry={save} />}
      <Button type="submit" working={working && 'Saving…'}>
        Change password
      </Button>
    </form>
  )
}
