import { CheckIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import type { Schedule, ScheduledShift, ShiftAssignment } from '@/api/planned'
import { cardClassName } from '@/components/ui/card'
import { otherHouse } from '@/features/schedule/words'
import { longDay, weekdayAndDay, weekFrom, type Day } from '@/lib/days'
import { hoursOf } from '@/lib/hours'
import { nameOf } from '@/lib/people'
import { factsOf, shiftAddress } from '@/lib/schedule'
import { cn } from '@/lib/utils'

interface WeekTableProps {
  schedule: Schedule
  /** The one a phone shows. */
  day: Day
  today: Day
}

/**
 * Seven days across and the shifts down. On a tablet it scrolls inside its card, and opens on
 * today. On a phone only one day shows, one shift under the other.
 */
export function WeekTable({ schedule, day, today }: WeekTableProps) {
  const { facility, from, shifts } = schedule
  const days = weekFrom(from)
  const rows = [...new Map(shifts.map(({ shift }) => [shift.id, shift])).values()]
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const box = scroller.current
    const column = box?.querySelector<HTMLElement>('[data-shown-day]')
    const names = box?.querySelector<HTMLElement>('thead th')
    if (box && column && names) box.scrollLeft = column.offsetLeft - names.offsetWidth
  }, [from, day])

  if (rows.length === 0) {
    return <p>{`${facility.name} has no shift yet. An administrator adds them on its page.`}</p>
  }

  return (
    <>
      <div ref={scroller} className={cn(cardClassName, 'relative overflow-x-auto')}>
        <table className="w-full border-separate border-spacing-0 text-left max-md:block md:min-w-[54rem] md:table-fixed">
          <thead className="max-md:hidden">
            <tr>
              <th scope="col" className="sticky left-0 z-1 w-31 border-r bg-card px-4 py-3">
                Shift
              </th>
              {days.map((column) => (
                <th
                  key={column}
                  scope="col"
                  data-shown-day={column === day || undefined}
                  className={cn(
                    'border-l px-3 py-3 font-semibold nth-2:border-l-0',
                    column === today && 'bg-accent text-accent-foreground',
                  )}
                >
                  {/* The weekday over the date when the column is narrow. */}
                  {weekdayAndDay(column).split(', ').map((part, index) => (
                    <span key={part} className="inline-block whitespace-nowrap max-xl:block">
                      {index === 0 ? <>{part},&nbsp;</> : part}
                    </span>
                  ))}
                  {column === today && <span className="sr-only">, today</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-md:block">
            {rows.map((shift) => (
              <tr key={shift.id} className="group max-md:block">
                <th
                  scope="row"
                  className="sticky left-0 z-1 border-t border-r bg-card px-4 py-3 align-top font-normal max-md:static max-md:block max-md:border-r-0 max-md:pb-1 max-md:group-first:border-t-0"
                >
                  <span className="block font-semibold">{shift.name}</span>
                  <span className="block text-[0.9rem] text-muted-foreground">
                    {hoursOf(shift)}
                  </span>
                </th>
                {days.map((column) => {
                  const scheduled = shifts.find(
                    (item) => item.shift.id === shift.id && item.day === column,
                  )

                  return (
                    <td
                      key={column}
                      // A cell as high as its row, so all of it can be pressed.
                      className={cn(
                        'h-px border-t border-l p-0 align-top nth-2:border-l-0 max-md:block max-md:h-auto max-md:border-0',
                        column !== day && 'max-md:hidden',
                      )}
                    >
                      {scheduled && <ShiftCell scheduled={scheduled} facilityId={facility.id} />}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shifts.some(({ people }) => people.some(({ worked }) => worked)) && (
        <p className="flex items-center gap-1.5 text-[0.9rem] text-muted-foreground">
          <CheckIcon aria-hidden className="size-4 text-primary" />
          Marked as worked
        </p>
      )}
    </>
  )
}

function ShiftCell({ scheduled, facilityId }: { scheduled: ScheduledShift; facilityId: string }) {
  const { shift, day, people } = scheduled
  const facts = factsOf(scheduled)

  return (
    <Link
      to={shiftAddress(facilityId, scheduled)}
      className="flex h-full min-h-28 flex-col gap-2 px-3 py-3 hover:bg-muted focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring max-md:min-h-touch max-md:px-4"
    >
      <span className="sr-only">{`${shift.name}, ${longDay(day)}: `}</span>
      {people.length === 0 && <span className="text-muted-foreground">Nobody yet</span>}
      {people.map((person) => (
        <PersonLine key={person.id} person={person} people={people} facilityId={facilityId} />
      ))}
      {facts.length > 0 && (
        <span className="mt-auto space-y-1 pt-1 text-[0.85rem]/snug font-semibold">
          {facts.map((fact) => (
            <span key={fact} className="block">
              {fact}
            </span>
          ))}
        </span>
      )}
    </Link>
  )
}

interface PersonLineProps {
  person: ShiftAssignment
  people: ShiftAssignment[]
  facilityId: string
}

/** A name, and under it whatever is out of the ordinary: who was planned and who came. */
function PersonLine({ person, people, facilityId }: PersonLineProps) {
  const { staffMember, worked, inactive, planned, replacesId } = person
  const replaced = people.find(({ id }) => id === replacesId)
  const missing = inactive ? 'Inactive' : worked === false ? 'Did not work' : null
  const facts = [
    replaced && `Instead of ${nameOf(replaced.staffMember)}`,
    !planned && !replaced && 'Added later',
    otherHouse(person, facilityId),
  ].filter(Boolean)

  return (
    <span className="block leading-snug">
      <span className={cn(missing && 'text-muted-foreground')}>
        {worked === true && (
          <CheckIcon aria-label="Worked:" className="mr-1 inline size-4 align-[-0.15em] text-primary" />
        )}
        {nameOf(staffMember)}
      </span>
      {missing && (
        <span className="block text-[0.85rem] font-semibold text-destructive">{missing}</span>
      )}
      {!missing &&
        facts.map((fact) => (
          <span key={String(fact)} className="block text-[0.85rem] text-muted-foreground">
            {fact}
          </span>
        ))}
    </span>
  )
}
