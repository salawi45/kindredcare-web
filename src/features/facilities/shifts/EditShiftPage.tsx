import { useNavigate, useParams } from 'react-router'
import { listShifts, updateShift } from '@/api/shifts'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { LOCATION_MESSAGES, SHIFT_MESSAGES } from '@/features/facilities/messages'
import { PartHeading } from '@/features/facilities/PartHeading'
import { RetireButton } from '@/features/facilities/RetireButton'
import { ShiftForm } from '@/features/facilities/shifts/ShiftForm'
import { useLocationWith } from '@/features/facilities/useLocationWith'

export function EditShiftPage() {
  const { id = '', shiftId = '' } = useParams()
  const navigate = useNavigate()
  const { result, retry } = useLocationWith(id, listShifts(id))
  const facility = result?.ok ? result.data.facility : null
  const shift = result?.ok ? result.data.items.find((item) => item.id === shiftId) : undefined

  return (
    <>
      <PartHeading
        title="Edit shift"
        heading={shift && `Edit ${shift.name}`}
        belongsTo={shift && facility ? `A shift of ${facility.name}` : undefined}
        retired={shift?.active === false}
      />
      {result === null && <Loading />}
      {result?.ok === false && (
        <FailureNotice failure={result.failure} onRetry={retry} messages={LOCATION_MESSAGES} />
      )}
      {facility && !shift && (
        <FailureNotice failure={{ kind: 'not-found' }} onRetry={retry} messages={SHIFT_MESSAGES} />
      )}
      {facility && shift && (
        <>
          <ShiftForm key={shift.id} facility={facility} shift={shift} />
          <RetireButton
            item={shift}
            request={(active) => updateShift(facility.id, shift.id, { active })}
            messages={SHIFT_MESSAGES}
            onChanged={() => void navigate(`/locations/${facility.id}`, { replace: true })}
          />
        </>
      )}
    </>
  )
}
