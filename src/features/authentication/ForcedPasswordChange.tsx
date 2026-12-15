import { PageHeading } from '@/components/PageHeading'
import { Button } from '@/components/ui/button'
import { ChangePasswordForm } from '@/features/authentication/ChangePasswordForm'
import { EntryScreen } from '@/features/authentication/EntryScreen'
import { useSession } from '@/hooks/useSession'

/** All an account with a temporary password can reach (D-044). */
export function ForcedPasswordChange() {
  const { signOut } = useSession()

  return (
    <EntryScreen>
      <PageHeading title="Choose a new password" />
      <p>Your password is temporary. Choose your own to continue.</p>
      <ChangePasswordForm />
      <Button variant="outline" onClick={signOut}>
        Sign out
      </Button>
    </EntryScreen>
  )
}
