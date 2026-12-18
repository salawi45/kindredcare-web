import { useNavigate, useParams } from 'react-router'
import { listRooms, updateRoom } from '@/api/rooms'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { LOCATION_MESSAGES, ROOM_MESSAGES } from '@/features/facilities/messages'
import { PartHeading } from '@/features/facilities/PartHeading'
import { RetireButton } from '@/features/facilities/RetireButton'
import { RoomForm } from '@/features/facilities/rooms/RoomForm'
import { useLocationWith } from '@/features/facilities/useLocationWith'

export function EditRoomPage() {
  const { id = '', roomId = '' } = useParams()
  const navigate = useNavigate()
  const { result, retry } = useLocationWith(id, listRooms(id))
  const facility = result?.ok ? result.data.facility : null
  const room = result?.ok ? result.data.items.find((item) => item.id === roomId) : undefined

  return (
    <>
      <PartHeading
        title="Edit room"
        heading={room && `Edit ${room.name}`}
        belongsTo={room && facility ? `A room of ${facility.name}` : undefined}
        retired={room?.active === false}
      />
      {result === null && <Loading />}
      {result?.ok === false && (
        <FailureNotice failure={result.failure} onRetry={retry} messages={LOCATION_MESSAGES} />
      )}
      {facility && !room && (
        <FailureNotice failure={{ kind: 'not-found' }} onRetry={retry} messages={ROOM_MESSAGES} />
      )}
      {facility && room && (
        <>
          <RoomForm key={room.id} facility={facility} room={room} />
          <RetireButton
            item={room}
            request={(active) => updateRoom(facility.id, room.id, { active })}
            messages={ROOM_MESSAGES}
            onChanged={() => void navigate(`/locations/${facility.id}`, { replace: true })}
          />
        </>
      )}
    </>
  )
}
