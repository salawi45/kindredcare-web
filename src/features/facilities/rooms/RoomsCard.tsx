import type { Result } from '@/api/client'
import type { Facility } from '@/api/facilities'
import type { Room } from '@/api/rooms'
import { Notice } from '@/components/Notice'
import { ListCard } from '@/features/facilities/ListCard'

interface RoomsCardProps {
  facility: Facility
  load: { result: Result<Room[]> | null; retry: () => void }
}

export function RoomsCard({ facility, load }: RoomsCardProps) {
  const base = `/locations/${facility.id}/rooms`

  return (
    <ListCard
      title="Rooms"
      load={load}
      empty="No rooms yet."
      add={{ to: `${base}/new`, label: 'Add room' }}
      summary={(rooms) => <BedCount rooms={rooms} licensedBeds={facility.licensedBeds} />}
      row={(room) => ({
        title: room.name,
        detail: count(room.beds, 'bed'),
        editTo: `${base}/${room.id}/edit`,
      })}
    />
  )
}

/**
 * Active rooms only. More beds than licensed is said as a fact. It blocks nothing, and never
 * says whether the location is in order (D-032).
 */
function BedCount({ rooms, licensedBeds }: { rooms: Room[]; licensedBeds: number }) {
  const active = rooms.filter((room) => room.active)
  const beds = active.reduce((sum, room) => sum + room.beds, 0)

  return (
    <>
      <p>
        {`${count(active.length, 'room')}, ${count(beds, 'bed')}. ` +
          `The license is for ${count(licensedBeds, 'bed')}.`}
      </p>
      {beds > licensedBeds && (
        <Notice>
          {`These rooms have ${beds} beds, more than the ${licensedBeds} on the license.`}
        </Notice>
      )}
    </>
  )
}

function count(number: number, noun: string): string {
  return `${number} ${noun}${number === 1 ? '' : 's'}`
}
