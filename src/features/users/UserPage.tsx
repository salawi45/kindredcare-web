import { Link, useParams } from 'react-router'
import { getUser, type User } from '@/api/users'
import { Detail, Details } from '@/components/Details'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { PageHeading } from '@/components/PageHeading'
import { buttonVariants } from '@/components/ui/button'
import { USER_MESSAGES } from '@/features/users/messages'
import { TemporaryPassword } from '@/features/users/TemporaryPassword'
import { useIssuedPassword } from '@/features/users/useIssuedPassword'
import { UserActions } from '@/features/users/UserActions'
import { UserTags } from '@/features/users/UserTags'
import { useLoad } from '@/hooks/useLoad'
import { useSession } from '@/hooks/useSession'
import { ROLE_LABELS } from '@/lib/roles'

export function UserPage() {
  const { id = '' } = useParams()

  // Anew for each user: a question or a password never carries over to the next one.
  return <OneUser key={id} id={id} />
}

function OneUser({ id }: { id: string }) {
  const { account } = useSession()
  const { result, retry, replace } = useLoad(getUser(id))
  const { issued, issue, clear } = useIssuedPassword()
  const user = result?.ok ? result.data : null

  if (issued) {
    return (
      <TemporaryPassword
        issued={issued}
        onDone={() => {
          clear()
          // A reset answers nothing, so the details are asked for again.
          retry()
        }}
      />
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <PageHeading title="User">{user?.email}</PageHeading>
        {user && <UserTags user={user} />}
      </div>
      {result === null && <Loading />}
      {result?.ok === false && (
        <FailureNotice failure={result.failure} onRetry={retry} messages={USER_MESSAGES} />
      )}
      {user && <UserDetails user={user} />}
      {user &&
        (user.id === account.id ? (
          <OwnAccount />
        ) : (
          <UserActions user={user} onChanged={replace} onPasswordReset={issue} />
        ))}
    </>
  )
}

/** D-044: nobody changes their own role or status, or resets their own password, here. */
function OwnAccount() {
  return (
    <div className="space-y-4">
      <p className="max-w-xl">
        This is your account. Another admin can change its role, reset its password or deactivate
        it.
      </p>
      <Link to="/change-password" className={buttonVariants({ variant: 'outline' })}>
        Change password
      </Link>
    </div>
  )
}

function UserDetails({ user }: { user: User }) {
  return (
    <Details>
      <Detail label="Email">{user.email}</Detail>
      <Detail label="Role">{ROLE_LABELS[user.role]}</Detail>
      <Detail label="Status">{user.active ? 'Active' : 'Inactive'}</Detail>
      <Detail label="Password">
        {user.mustChangePassword ? 'Temporary' : 'Chosen by the user'}
      </Detail>
      <Detail label="Added">
        {new Date(user.createdAt).toLocaleDateString('en-US', { dateStyle: 'long' })}
      </Detail>
    </Details>
  )
}
