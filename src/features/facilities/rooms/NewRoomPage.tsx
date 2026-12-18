import { useParams } from 'react-router'
import { getFacility } from '@/api/facilities'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { LOCATION_MESSAGES } from '@/features/facilities/messages'
import { PartHeading } from '@/features/facilities/PartHeading'
import { RoomForm } from '@/features/facilities/rooms/RoomForm'
import { useLoad } from '@/hooks/useLoad'

export function NewRoomPage() {
  const { id = '' } = useParams()
  const { result, retry } = useLoad(getFacility(id))

  return (
    <>
      <PartHeading
        title="Add room"
        heading={result?.ok ? `Add a room to ${result.data.name}` : undefined}
      />
      {result === null && <Loading />}
      {result?.ok === false && (
        <FailureNotice failure={result.failure} onRetry={retry} messages={LOCATION_MESSAGES} />
      )}
      {result?.ok && <RoomForm facility={result.data} />}
    </>
  )
}
