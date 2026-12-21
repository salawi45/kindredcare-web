import type { RoomAssignment } from '@/api/planned'
import type { Resident, Stay } from '@/api/residents'
import type { Room } from '@/api/rooms'
import { CardGroup, CardRow, CardSection, CardText } from '@/components/CardSection'
import { ButtonLink } from '@/components/PageTop'
import { END_REASONS, labelOf, roomAndBed, STAY_KINDS } from '@/features/residents/words'
import { fromToday, shortDay, type Day } from '@/lib/days'
import { shows } from '@/lib/features'

interface StayCardProps {
  resident: Resident
  /** null while loading, and in the normal app, which has no rooms of residents yet. */
  rooms: RoomAssignment[] | null
  /** The rooms of the house they live in, to know which ones have two beds. */
  houseRooms: Room[]
  today: Day
}

/** Where they live, the rooms they had, and earlier stays. Nothing is ever overwritten. */
export function StayCard({ resident, rooms, houseRooms, today }: StayCardProps) {
  const { id, openStay, stays } = resident
  const withRooms = shows('rooms-and-beds')
  const past = stays.filter((stay) => stay.endedOn !== null)
  const ofStay = rooms?.filter(({ residencyId }) => residencyId === openStay?.id) ?? []
  const next = ofStay.find(({ startedOn }) => startedOn > today)
  const earlier = ofStay.filter(({ endedOn }) => endedOn !== null && endedOn <= today)
  const current = ofStay.find((room) => room !== next && !earlier.includes(room))

  function placeOf({ room, bed }: RoomAssignment): string {
    const beds = houseRooms.find((item) => item.id === room.id)?.beds ?? 1

    return roomAndBed(room, bed, beds)
  }

  return (
    <CardSection
      title={withRooms ? 'Stay and room' : 'Stay'}
      action={
        openStay ? (
          <ButtonLink to={`/residents/${id}/stays/${openStay.id}/edit`} about="stay">
            Edit
          </ButtonLink>
        ) : (
          <ButtonLink to={`/residents/${id}/stays/new`}>Add stay</ButtonLink>
        )
      }
    >
      {openStay ? (
        <CardText>
          <div>
            <p className="text-lg font-semibold">
              {openStay.facility.name}
              {current && `, ${placeOf(current)}`}
            </p>
            <p className="text-muted-foreground">{sinceText(openStay, today)}</p>
            {current && (earlier.length > 0 || next) && (
              <p className="text-muted-foreground">
                {next
                  ? `In this room from ${shortDay(current.startedOn)} to ${shortDay(next.startedOn)}`
                  : `In this room since ${shortDay(current.startedOn)}`}
              </p>
            )}
            {next && <p>{`${placeOf(next)} from ${shortDay(next.startedOn)}`}</p>}
            {withRooms && rooms && !current && !next && (
              <p className="text-muted-foreground">No room yet.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            {withRooms && (
              <ButtonLink to={`/residents/${id}/room`}>
                {current || next ? 'Change room' : 'Choose a room'}
              </ButtonLink>
            )}
            <ButtonLink to={`/residents/${id}/stays/${openStay.id}/end`}>End the stay</ButtonLink>
          </div>
        </CardText>
      ) : (
        <CardText>
          <p>They don't live here now.</p>
        </CardText>
      )}
      {earlier.length > 0 && (
        <CardGroup title="Earlier rooms">
          {earlier.map((room) => (
            <CardRow
              key={room.id}
              title={placeOf(room)}
              detail={`${shortDay(room.startedOn)} to ${shortDay(room.endedOn ?? '')}`}
            />
          ))}
        </CardGroup>
      )}
      {past.length > 0 && (
        <CardGroup title={openStay ? 'Earlier stays' : 'Stays'}>
          {past.map((stay) => (
            <CardRow
              key={stay.id}
              title={stay.facility.name}
              detail={
                <>
                  {`${shortDay(stay.admittedOn)} to ${shortDay(stay.endedOn ?? '')}`}
                  {` · ${labelOf(STAY_KINDS, stay.kind)} · ${labelOf(END_REASONS, stay.endReason)}`}
                </>
              }
              action={
                <ButtonLink to={`/residents/${id}/stays/${stay.id}/edit`} about="this stay">
                  Edit
                </ButtonLink>
              }
            />
          ))}
        </CardGroup>
      )}
    </CardSection>
  )
}

/** "Long term, moved in Mar 3, 2025" */
function sinceText({ kind, admittedOn }: Stay, today: Day): string {
  const label = labelOf(STAY_KINDS, kind)

  return admittedOn > today
    ? `${label}, moves in ${shortDay(admittedOn)}, ${fromToday(admittedOn, today)}`
    : `${label}, moved in ${shortDay(admittedOn)}`
}
