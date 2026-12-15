import { ChevronRightIcon } from 'lucide-react'
import { Link } from 'react-router'
import { listFacilities, type Facility } from '@/api/facilities'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { PageHeading } from '@/components/PageHeading'
import { buttonVariants } from '@/components/ui/button'
import { InactiveLabel } from '@/features/facilities/InactiveLabel'
import { useLoad } from '@/hooks/useLoad'
import { useSession } from '@/hooks/useSession'

export function LocationsPage() {
  const { isAdministrator } = useSession()
  const { result, retry } = useLoad(listFacilities())

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeading title="Locations" />
        {isAdministrator && (
          <Link to="/locations/new" className={buttonVariants()}>
            Add location
          </Link>
        )}
      </div>
      {result === null && <Loading />}
      {result?.ok === false && <FailureNotice failure={result.failure} onRetry={retry} />}
      {result?.ok && <LocationList facilities={result.data} />}
    </>
  )
}

function LocationList({ facilities }: { facilities: Facility[] }) {
  if (facilities.length === 0) {
    return <p>There are no locations yet.</p>
  }

  return (
    <ul className="space-y-3">
      {facilities.map((facility) => (
        <li key={facility.id}>
          <Link
            to={`/locations/${facility.id}`}
            className="flex min-h-touch items-center gap-4 rounded-lg border border-input bg-card px-5 py-4 hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="flex min-w-0 flex-1 flex-col items-start gap-x-4 gap-y-2 md:flex-row md:items-center md:justify-between">
              <span className="min-w-0">
                <span className="block text-lg font-semibold wrap-anywhere">
                  {facility.name}
                </span>{' '}
                <span className="block text-muted-foreground">
                  {facility.licensedBeds} licensed{' '}
                  {facility.licensedBeds === 1 ? 'bed' : 'beds'}
                </span>
              </span>{' '}
              {!facility.active && <InactiveLabel />}
            </span>
            <ChevronRightIcon
              aria-hidden
              className="size-6 shrink-0 text-muted-foreground"
            />
          </Link>
        </li>
      ))}
    </ul>
  )
}
