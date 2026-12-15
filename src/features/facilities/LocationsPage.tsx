import { Link } from 'react-router'
import { listFacilities, type Facility } from '@/api/facilities'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { PageHeading } from '@/components/PageHeading'
import { RowLink } from '@/components/RowLink'
import { Tag } from '@/components/Tag'
import { buttonVariants } from '@/components/ui/button'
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
          <RowLink
            to={`/locations/${facility.id}`}
            title={facility.name}
            detail={`${facility.licensedBeds} licensed ${
              facility.licensedBeds === 1 ? 'bed' : 'beds'
            }`}
            tags={!facility.active && <Tag>Inactive</Tag>}
          />
        </li>
      ))}
    </ul>
  )
}
