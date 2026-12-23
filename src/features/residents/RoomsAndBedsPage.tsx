import { useId } from 'react'
import { Link } from 'react-router'
import { listFacilities, type Facility } from '@/api/facilities'
import { getOccupancy } from '@/api/occupancy'
import type { Occupancy, OccupancyBed, OccupancyRoom } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { HouseFilter } from '@/components/HouseFilter'
import { PageTop } from '@/components/PageTop'
import { DayStepper } from '@/components/Stepper'
import { Tag } from '@/components/Tag'
import { buttonVariants } from '@/components/ui/button'
import { cardClassName } from '@/components/ui/card'
import { isFree } from '@/lib/beds'
import { useChoices } from '@/hooks/useChoices'
import { useLoad } from '@/hooks/useLoad'
import { isDay, shortDay } from '@/lib/days'
import { todayAt } from '@/lib/houses'
import { calledName } from '@/lib/people'
import { cn } from '@/lib/utils'
import { count } from '@/lib/words'

export function RoomsAndBedsPage() {
  const houses = useLoad(listFacilities())

  return (
    <>
      <PageTop title="Rooms and beds" />
      <Loaded load={houses}>{(loaded) => <RoomsOfDay houses={loaded} />}</Loaded>
    </>
  )
}

function RoomsOfDay({ houses }: { houses: Facility[] }) {
  const { chosen, choose } = useChoices()
  const house = chosen('house')
  const today = todayAt(houses, house)
  const asked = chosen('day')
  const day = asked && isDay(asked) ? asked : today
  const load = useLoad(getOccupancy(day, house ?? undefined))

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <HouseFilter
          houses={houses}
          value={house}
          onChange={(id) => choose({ house: id })}
          withAll
        />
        <DayStepper
          day={day}
          today={today}
          onChange={(next) => choose({ day: next === today ? null : next })}
        />
      </div>
      <Loaded load={load}>
        {(occupancies) =>
          occupancies.map((occupancy) => (
            <HouseRooms key={occupancy.facility.id} occupancy={occupancy} />
          ))
        }
      </Loaded>
    </>
  )
}

function HouseRooms({ occupancy }: { occupancy: Occupancy }) {
  const id = useId()
  const { facility, rooms, withoutRoom } = occupancy
  const beds = rooms.flatMap((room) => room.beds)
  const free = beds.filter(isFree).length

  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-4">
        <h2 id={id} className="text-xl font-semibold">
          {facility.name}
        </h2>
        <p className="text-muted-foreground">
          {`${count(beds.length, 'bed')}, ${free === 0 ? 'none' : free} free`}
        </p>
      </div>
      {withoutRoom.length > 0 && <WithoutRoom residents={withoutRoom} />}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {rooms.map((room) => (
          <li key={room.id} className={cn(cardClassName, 'overflow-clip')}>
            <RoomBeds room={room} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Each name is a box of its own, so a tap between two lines never opens someone else. */
function WithoutRoom({ residents }: { residents: Occupancy['withoutRoom'] }) {
  const id = useId()

  return (
    <div className="space-y-2 rounded-lg border bg-muted px-5 py-4">
      <p id={id}>No room yet</p>
      <ul aria-labelledby={id} className="flex flex-wrap gap-2">
        {residents.map((resident) => (
          <li key={resident.id} className="flex max-w-full">
            <Link
              to={`/residents/${resident.id}`}
              className={cn(buttonVariants({ variant: 'outline' }), 'min-w-0 shrink px-4 text-left')}
            >
              <span className="min-w-0 wrap-anywhere">{calledName(resident)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function RoomBeds({ room }: { room: OccupancyRoom }) {
  return (
    <>
      <h3 className="px-4 pt-3 pb-2 font-semibold">{room.name}</h3>
      <ul className="divide-y border-t">
        {room.beds.map((bed) => (
          <li key={bed.bed}>
            <BedRow bed={bed} numbered={room.beds.length > 1} />
          </li>
        ))}
      </ul>
    </>
  )
}

function BedRow({ bed, numbered }: { bed: OccupancyBed; numbered: boolean }) {
  const { resident, startedOn, endedOn, nextStartsOn, awaySince } = bed
  const label = numbered && (
    <span className="block text-[0.9rem] text-muted-foreground">{`Bed ${bed.bed}`}</span>
  )

  if (resident === null) {
    return (
      <div className="flex min-h-touch flex-col justify-center px-4 py-2.5">
        {label}
        {nextStartsOn === null ? (
          <span>
            <Tag tone="done">Free</Tag>
          </span>
        ) : (
          <span className="text-muted-foreground">{`Taken from ${shortDay(nextStartsOn)}`}</span>
        )}
      </div>
    )
  }

  return (
    <Link
      to={`/residents/${resident.id}`}
      className="flex min-h-touch flex-col justify-center px-4 py-2.5 hover:bg-muted focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring"
    >
      {label}
      <span className="font-semibold wrap-anywhere">{calledName(resident)}</span>
      <span className="text-[0.9rem] text-muted-foreground">
        {endedOn ? `Until ${shortDay(endedOn)}` : `Since ${shortDay(startedOn ?? '')}`}
      </span>
      {awaySince && (
        <span className="pt-1">
          <Tag tone="strong">At the hospital</Tag>
        </span>
      )}
    </Link>
  )
}
