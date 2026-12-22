import { Link } from 'react-router'
import { listFacilities, type Facility } from '@/api/facilities'
import { listClosures } from '@/api/houseStatuses'
import type { HouseClosure } from '@/api/planned'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { PageHeading } from '@/components/PageHeading'
import { RowLink, RowList } from '@/components/RowLink'
import { Tag } from '@/components/Tag'
import { buttonVariants } from '@/components/ui/button'
import { useLoad } from '@/hooks/useLoad'
import { useSession } from '@/hooks/useSession'
import { shows } from '@/lib/features'
import { statusLabel } from '@/lib/houses'

export function LocationsPage() {
  const { isAdministrator } = useSession()
  const { result, retry } = useLoad(listFacilities())
  // Asked for at the same time. The list doesn't wait for it, and doesn't fail with it.
  const closures = useLoad(shows('licenses') ? listClosures() : null).result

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
      {result?.ok && (
        <LocationList facilities={result.data} closures={closures?.ok ? closures.data : []} />
      )}
    </>
  )
}

function LocationList({
  facilities,
  closures,
}: {
  facilities: Facility[]
  closures: HouseClosure[]
}) {
  if (facilities.length === 0) {
    return <p>There are no locations yet.</p>
  }

  return (
    <RowList>
      {facilities.map((facility) => {
        const closure = closures.find((closed) => closed.facility.id === facility.id)

        return (
          <li key={facility.id}>
            <RowLink
              to={`/locations/${facility.id}`}
              title={facility.name}
              detail={`${facility.licensedBeds} licensed ${
                facility.licensedBeds === 1 ? 'bed' : 'beds'
              }`}
              tags={
                (closure || !facility.active) && (
                  <>
                    {closure && <Tag tone="strong">{statusLabel(closure.status)}</Tag>}
                    {!facility.active && <Tag>Inactive</Tag>}
                  </>
                )
              }
            />
          </li>
        )
      })}
    </RowList>
  )
}
