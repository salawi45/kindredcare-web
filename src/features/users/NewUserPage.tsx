import { useNavigate } from 'react-router'
import { PageHeading } from '@/components/PageHeading'
import { NewUserForm } from '@/features/users/NewUserForm'
import { TemporaryPassword } from '@/features/users/TemporaryPassword'
import { useIssuedPassword } from '@/features/users/useIssuedPassword'

export function NewUserPage() {
  const navigate = useNavigate()
  const { issued, issue } = useIssuedPassword()

  if (issued) {
    return (
      <TemporaryPassword
        issued={issued}
        onDone={() => void navigate(`/users/${issued.user.id}`, { replace: true })}
      />
    )
  }

  return (
    <>
      <PageHeading title="Add user" />
      <NewUserForm onAdded={issue} />
    </>
  )
}
