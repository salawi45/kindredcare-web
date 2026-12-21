import { listFacilities, type Facility } from '@/api/facilities'
import type { Schedule } from '@/api/planned'
import { getSchedule } from '@/api/schedule'
import { Loaded } from '@/components/CardSection'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { Button } from '@/components/ui/button'
import { cardClassName } from '@/components/ui/card'
import { useWeek } from '@/features/schedule/useWeek'
import { isThere } from '@/features/schedule/words'
import { useLoad } from '@/hooks/useLoad'
import { dayRange, weekdayAndDay, weekFrom } from '@/lib/days'
import { hoursOf } from '@/lib/hours'
import { nameOf } from '@/lib/people'
import { cn } from '@/lib/utils'

/**
 * One week of one house on one page. It is posted outside the app, so it holds staff names
 * and never a resident's (D-060): the week it asks for has none.
 */
export function PrintWeekPage() {
  const houses = useLoad(listFacilities())

  return (
    <Loaded load={houses}>
      {(loaded) =>
        loaded.length > 0 ? (
          <PrintWeek houses={loaded} />
        ) : (
          <PageTop title="Print the week" detail="There is no location yet." />
        )
      }
    </Loaded>
  )
}

function PrintWeek({ houses }: { houses: Facility[] }) {
  const { house, from, to, query } = useWeek(houses)
  const load = useLoad(getSchedule(house?.id ?? '', from, to))

  return (
    <>
      <PageTop
        title="Print the week"
        detail="Staff names only. To send it, choose “Save as PDF” when you print."
      >
        <ButtonLink to={`/schedule?${query}`}>Back to the week</ButtonLink>
        <Button onClick={() => window.print()}>Print</Button>
      </PageTop>
      <Loaded load={load}>{(schedule) => <WeekSheet schedule={schedule} />}</Loaded>
    </>
  )
}

/** Wide paper, and nothing on it but the week. */
const PAPER = '@page { size: landscape; margin: 12mm }'

function WeekSheet({ schedule }: { schedule: Schedule }) {
  const { facility, from, to, shifts } = schedule
  const rows = [...new Map(shifts.map(({ shift }) => [shift.id, shift])).values()]

  return (
    <section
      aria-label="The page that is printed"
      className={cn(
        cardClassName,
        'space-y-4 overflow-x-auto p-5 print:overflow-visible print:border-0 print:p-0 print:shadow-none',
      )}
    >
      <style>{PAPER}</style>
      <h2 className="text-xl font-semibold">{`${facility.name}, ${dayRange(from, to)}`}</h2>
      <table className="w-full min-w-[56rem] table-fixed border-collapse text-left text-[15px]/snug print:min-w-0 print:text-[11pt]/snug">
        <thead>
          <tr>
            <th scope="col" className="w-28 border border-input px-2 py-1.5">
              Shift
            </th>
            {weekFrom(from).map((day) => (
              <th key={day} scope="col" className="border border-input px-2 py-1.5">
                {weekdayAndDay(day)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((shift) => (
            <tr key={shift.id} className="align-top">
              <th scope="row" className="border border-input px-2 py-2 font-normal">
                <span className="block font-semibold">{shift.name}</span>
                {hoursOf(shift)}
              </th>
              {weekFrom(from).map((day) => (
                <td key={day} className="h-24 border border-input px-2 py-2">
                  {shifts
                    .filter((item) => item.shift.id === shift.id && item.day === day)
                    .flatMap(({ people }) => people.filter(isThere))
                    .map(({ id, staffMember }) => (
                      <span key={id} className="mb-1.5 block">
                        {nameOf(staffMember)}
                      </span>
                    ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
