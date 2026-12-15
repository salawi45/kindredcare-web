import { PageHeading } from '@/components/PageHeading'
import { ChangePasswordForm } from '@/features/authentication/ChangePasswordForm'

export function ChangePasswordPage() {
  return (
    <>
      <PageHeading title="Change password" />
      <ChangePasswordForm />
    </>
  )
}
