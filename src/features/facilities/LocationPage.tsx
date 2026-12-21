import { Link, useParams } from 'react-router'
import { getFacility, type Facility } from '@/api/facilities'
import { listHouseStatuses } from '@/api/houseStatuses'
import { listLicenses } from '@/api/licenses'
import { listRooms } from '@/api/rooms'
import { listShifts } from '@/api/shifts'
import { Detail, Details } from '@/components/Details'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { PageHeading } from '@/components/PageHeading'
import { Tag } from '@/components/Tag'
import { buttonVariants } from '@/components/ui/button'
import { ActivationButton } from '@/features/facilities/ActivationButton'
import { HouseStatusCard } from '@/features/facilities/licenses/HouseStatusCard'
import { LicensesCard } from '@/features/facilities/licenses/LicensesCard'
import { LOCATION_MESSAGES } from '@/features/facilities/messages'
import { RoomsCard } from '@/features/facilities/rooms/RoomsCard'
import { ShiftsCard } from '@/features/facilities/shifts/ShiftsCard'
import { timeZoneLabel } from '@/features/facilities/timeZones'
import { useLoad } from '@/hooks/useLoad'
import { useSession } from '@/hooks/useSession'
import { shows } from '@/lib/features'

export function LocationPage() {
  const { id = '' } = useParams()
  const { isAdministrator } = useSession()
  const { result, retry, replace } = useLoad(getFacility(id))
  // Asked for at the same time as the location, so a tablet waits once.
  const rooms = useLoad(listRooms(id))
  const shifts = useLoad(listShifts(id))
  const licenses = useLoad(shows('licenses') ? listLicenses(id) : null)
  const statuses = useLoad(shows('licenses') ? listHouseStatuses(id) : null)
  const facility = result?.ok ? result.data : null

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <PageHeading title="Location">{facility?.name}</PageHeading>
        {facility?.active === false && <Tag>Inactive</Tag>}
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
      {facility && shows('rooms-and-beds') && (
        <Link
          to={`/residents/rooms?house=${facility.id}`}
          className={buttonVariants({ variant: 'outline' })}
        >
          Who lives in which room
        </Link>
      )}
      {facility && shows('licenses') && <LicensesCard facility={facility} load={licenses} />}
      {facility && <RoomsCard facility={facility} load={rooms} />}
      {facility && <ShiftsCard facility={facility} load={shifts} />}
      {facility && shows('licenses') && <HouseStatusCard facility={facility} load={statuses} />}
    </>
  )
}

function LocationDetails({ facility }: { facility: Facility }) {
  return (
    <Details>
      <Detail label="License number">{facility.licenseNumber ?? 'None recorded'}</Detail>
      <Detail label="Licensed beds">{facility.licensedBeds}</Detail>
      <Detail label="Address">
        <span className="whitespace-pre-line">{facility.address}</span>
      </Detail>
      <Detail label="Time zone">{timeZoneLabel(facility.timeZone)}</Detail>
      <Detail label="Status">{facility.active ? 'Active' : 'Inactive'}</Detail>
      <Detail label="Added">{addedOn(facility)}</Detail>
    </Details>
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
