import { useState } from 'react'
import type { Failure } from '@/api/client'
import { resetPassword, updateUser, type User, type UserChanges } from '@/api/users'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FailureNotice } from '@/components/FailureNotice'
import { Button } from '@/components/ui/button'
import { USER_MESSAGES } from '@/features/users/messages'
import { newTemporaryPassword } from '@/features/users/temporaryPassword'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'

/** One thing to do to a user. Without `changes` it resets the password. */
interface Action {
  label: string
  workingLabel: string
  question: string
  consequence: string
  destructive?: boolean
  changes?: UserChanges
}

const RESET_MESSAGES = {
  ...USER_MESSAGES,
  'no-connection':
    "Can't reach KindredCare. The password may already have been reset. Try again to get a new one.",
}

interface UserActionsProps {
  user: User
  /** Receives the user as the API answered it. */
  onChanged: (user: User) => void
  /** Receives the new temporary password, once the API has accepted it. */
  onPasswordReset: (user: User, temporaryPassword: string) => void
}

/** What an admin can do to someone else's account. Each action asks first (D-044). */
export function UserActions({ user, onChanged, onPasswordReset }: UserActionsProps) {
  const { call } = useSession()
  // The action stays while the question closes, so its words do not change on the way out.
  const [action, setAction] = useState<Action | null>(null)
  const [asking, setAsking] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [working, submit] = useSubmit()

  function ask(next: Action) {
    setFailure(null)
    setAnnouncement('')
    setAction(next)
    setAsking(true)
  }

  function change(changes: UserChanges) {
    void submit(
      () => call(updateUser(user.id, changes)),
      (result) => {
        if (result.ok) {
          setAsking(false)
          setAnnouncement(stateOf(result.data))
          onChanged(result.data)
        } else {
          setFailure(result.failure)
        }
      },
    )
  }

  function reset() {
    const temporaryPassword = newTemporaryPassword()
    void submit(
      () => call(resetPassword(user.id, { temporaryPassword })),
      (result) => {
        if (result.ok) {
          onPasswordReset(user, temporaryPassword)
          return 'leaving'
        }
        setFailure(result.failure)
      },
    )
  }

  function confirm() {
    setFailure(null)
    if (action?.changes) {
      change(action.changes)
    } else {
      reset()
    }
  }

  const actions = [roleAction(user), resetAction(user), activationAction(user)]

  return (
    <>
      <div className="flex flex-wrap gap-3">
        {actions.map((offered, index) => (
          // By position: "Deactivate" becomes "Reactivate" and keeps the keyboard focus.
          <Button key={index} variant="outline" onClick={() => ask(offered)}>
            {offered.label}
          </Button>
        ))}
      </div>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {action && (
        <ConfirmDialog
          open={asking}
          onCancel={() => setAsking(false)}
          question={action.question}
          consequence={action.consequence}
          confirmLabel={action.label}
          workingLabel={action.workingLabel}
          working={working}
          destructive={action.destructive}
          onConfirm={confirm}
        >
          {failure && (
            <FailureNotice
              failure={failure}
              onRetry={confirm}
              messages={action.changes ? USER_MESSAGES : RESET_MESSAGES}
            />
          )}
        </ConfirmDialog>
      )}
    </>
  )
}

function roleAction({ email, role }: User): Action {
  return role === 'agent'
    ? {
        label: 'Make admin',
        workingLabel: 'Saving…',
        question: `Make ${email} an admin?`,
        consequence:
          'They will be able to manage users, locations and staff records. They will have to sign in again.',
        changes: { role: 'administrator' },
      }
    : {
        label: 'Make agent',
        workingLabel: 'Saving…',
        question: `Make ${email} an agent?`,
        consequence:
          'They will no longer manage users, locations or staff records. They will have to sign in again.',
        changes: { role: 'agent' },
      }
}

function resetAction({ email }: User): Action {
  return {
    label: 'Reset password',
    workingLabel: 'Resetting…',
    question: `Reset the password of ${email}?`,
    consequence: 'Their current password stops working and they are signed out.',
  }
}

function activationAction({ email, active }: User): Action {
  return active
    ? {
        label: 'Deactivate',
        workingLabel: 'Deactivating…',
        question: `Deactivate ${email}?`,
        consequence: "They are signed out and can't sign in. The account is kept.",
        destructive: true,
        changes: { active: false },
      }
    : {
        label: 'Reactivate',
        workingLabel: 'Reactivating…',
        question: `Reactivate ${email}?`,
        consequence: 'They can sign in again.',
        changes: { active: true },
      }
}

/** Said to screen readers after a change. */
function stateOf({ email, role, active }: User): string {
  const roleName = role === 'administrator' ? 'an admin' : 'an agent'

  return `${email} is now ${roleName}, ${active ? 'active' : 'inactive'}.`
}
