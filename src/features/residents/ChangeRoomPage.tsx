import { useNavigate, useParams } from 'react-router'
import type { Facility } from '@/api/facilities'
import { assignRoom, getOccupancy } from '@/api/occupancy'
import type { Resident, Stay } from '@/api/residents'
import { Loaded } from '@/components/CardSection'
import { Notice } from '@/components/Notice'
import { PageTop } from '@/components/PageTop'
import { RecordForm, TextField } from '@/components/RecordForm'
import { BedField } from '@/features/residents/BedField'
import { bedOf } from '@/features/residents/beds'
import { useResident } from '@/features/residents/useResident'
import { RESIDENT_MESSAGES } from '@/features/residents/words'
import { useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { isDay } from '@/lib/days'
import { todayAt } from '@/lib/houses'
import { nameOf } from '@/lib/people'

export function ChangeRoomPage() {
  const { id = '' } = useParams()
  const load = useResident(id)
  const person = load.result?.ok ? load.result.data[0] : null

  return (
    <>
      <PageTop
        title="Change room"
        detail={
          person
            ? [nameOf(person), person.openStay?.facility.name].filter(Boolean).join(', ')
            : undefined
        }
      />
      <Loaded load={load} messages={RESIDENT_MESSAGES}>
        {([resident, houses]) =>
          resident.openStay ? (
            <ChangeRoomForm resident={resident} stay={resident.openStay} houses={houses} />
          ) : (
            <Notice>They don't live here now, so there is no room to change.</Notice>
          )
        }
      </Loaded>
    </>
  )
}

interface ChangeRoomFormProps {
  resident: Resident
  stay: Stay
  houses: Facility[]
}

function ChangeRoomForm({ resident, stay, houses }: ChangeRoomFormProps) {
  const { call } = useSession()
  const navigate = useNavigate()
  const backTo = `/residents/${resident.id}`
  const today = todayAt(houses, stay.facility.id)
  const form = useRecordForm({
    // Before the move-in day there is no room to have.
    initial: { startedOn: stay.admittedOn > today ? stay.admittedOn : today, roomId: '' },
    check: (draft) =>
      missing(draft, { startedOn: 'Enter the first day.', roomId: 'Choose a room.' }),
    send: ({ startedOn, roomId }) =>
      call(assignRoom(resident.id, stay.id, { ...bedOf(roomId), startedOn })),
    onSaved: () => void navigate(backTo, { replace: true }),
  })
  const { startedOn } = form.draft
  const occupancy = useLoad(isDay(startedOn) ? getOccupancy(startedOn, stay.facility.id) : null)

  return (
    <RecordForm form={form} cancelTo={backTo}>
      <p>The room they have now is kept on their page, with its dates.</p>
      <TextField form={form} name="startedOn" type="date" label="First day in the new room" />
      <BedField form={form} occupancy={occupancy.result} />
    </RecordForm>
  )
}
