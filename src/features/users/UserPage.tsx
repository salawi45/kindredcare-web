import { useParams } from 'react-router'
import { getUser, type User } from '@/api/users'
import { Detail, Details } from '@/components/Details'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { PageHeading } from '@/components/PageHeading'
import { USER_MESSAGES } from '@/features/users/messages'
import { UserTags } from '@/features/users/UserTags'
import { useLoad } from '@/hooks/useLoad'
import { ROLE_LABELS } from '@/lib/roles'

export function UserPage() {
  const { id = '' } = useParams()
  const { result, retry } = useLoad(getUser(id))
  const user = result?.ok ? result.data : null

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
    </>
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
