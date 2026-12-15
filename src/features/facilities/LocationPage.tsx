import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { getFacility, type Facility } from '@/api/facilities'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { PageHeading } from '@/components/PageHeading'
import { buttonVariants } from '@/components/ui/button'
import { ActivationButton } from '@/features/facilities/ActivationButton'
import { InactiveLabel } from '@/features/facilities/InactiveLabel'
import { LOCATION_MESSAGES } from '@/features/facilities/messages'
import { timeZoneLabel } from '@/features/facilities/timeZones'
import { useLoad } from '@/hooks/useLoad'
import { useSession } from '@/hooks/useSession'

export function LocationPage() {
  const { id = '' } = useParams()
  const { isAdministrator } = useSession()
  const { result, retry, replace } = useLoad(getFacility(id))
  const facility = result?.ok ? result.data : null

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <PageHeading title="Location">{facility?.name}</PageHeading>
        {facility?.active === false && <InactiveLabel />}
      </div>
      {result === null && <Loading />}
      {result?.ok === false && (
        <FailureNotice
          failure={result.failure}
          onRetry={retry}
          messages={{ 'not-found': LOCATION_MESSAGES['not-found'] }}
        />
      )}
      {facility && <LocationDetails facility={facility} />}
      {facility && isAdministrator && (
        <div className="flex flex-wrap items-start gap-3">
          <Link to={`/locations/${facility.id}/edit`} className={buttonVariants()}>
            Edit
          </Link>
          <ActivationButton facility={facility} onChanged={replace} />
        </div>
      )}
    </>
  )
}

function LocationDetails({ facility }: { facility: Facility }) {
  return (
    <dl className="divide-y rounded-lg border bg-card px-5">
      <Detail label="License number">{facility.licenseNumber ?? 'None recorded'}</Detail>
      <Detail label="Licensed beds">{facility.licensedBeds}</Detail>
      <Detail label="Address">
        <span className="whitespace-pre-line">{facility.address}</span>
      </Detail>
      <Detail label="Time zone">{timeZoneLabel(facility.timeZone)}</Detail>
      <Detail label="Status">{facility.active ? 'Active' : 'Inactive'}</Detail>
      <Detail label="Added">{addedOn(facility)}</Detail>
    </dl>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="gap-4 py-4 md:flex">
      <dt className="text-muted-foreground md:w-48 md:shrink-0">{label}</dt>
      <dd className="min-w-0 font-medium wrap-anywhere">{children}</dd>
    </div>
  )
}

/** The day at the location itself, whatever the tablet is set to. */
function addedOn({ createdAt, timeZone }: Facility): string {
  const date = new Date(createdAt)
  try {
    return date.toLocaleDateString('en-US', { dateStyle: 'long', timeZone })
  } catch {
    // A zone this browser does not know.
    return date.toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' })
  }
}
