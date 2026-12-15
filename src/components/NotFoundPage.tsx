import { Link } from 'react-router'
import { PageHeading } from '@/components/PageHeading'
import { buttonVariants } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <>
      <PageHeading title="Page not found" />
      <p>There is nothing at this address.</p>
      <Link to="/locations" className={buttonVariants({ variant: 'outline' })}>
        Go to Locations
      </Link>
    </>
  )
}
