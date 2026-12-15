import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { PageHeading } from '@/components/PageHeading'
import { buttonVariants } from '@/components/ui/button'
import { useSession } from '@/hooks/useSession'

/** Hides a page from agents (D-042). The API is what refuses them. */
export function AdministratorsOnly({ children }: { children: ReactNode }) {
  const { isAdministrator } = useSession()
  if (isAdministrator) return children

  return (
    <>
      <PageHeading title="No access" />
      <p>You don't have access to this page.</p>
      <Link to="/locations" className={buttonVariants({ variant: 'outline' })}>
        Go to Locations
      </Link>
    </>
  )
}
