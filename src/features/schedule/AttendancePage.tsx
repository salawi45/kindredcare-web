import { listFacilities, type Facility } from '@/api/facilities'
import type { ScheduledShift } from '@/api/planned'
import { getAttendance } from '@/api/schedule'
import { Loaded } from '@/components/CardSection'
import { HouseFilter } from '@/components/HouseFilter'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { Stepper } from '@/components/Stepper'
import { Button } from '@/components/ui/button'
import { cardClassName } from '@/components/ui/card'
import { useChoices } from '@/hooks/useChoices'
import { useLoad } from '@/hooks/useLoad'
import { isMonth, longMonth, monthOf, moveMonth, weekdayAndNumber } from '@/lib/days'
import { chosenHouse, todayAt } from '@/lib/houses'
import { nameOf } from '@/lib/people'
import { cn } from '@/lib/utils'

/** Who was planned and who worked, for administrators to compare with the timesheet. */
export function AttendancePage() {
  const houses = useLoad(listFacilities())

  return (
    <Loaded load={houses}>
      {(loaded) =>
        loaded.length > 0 ? (
          <Attendance houses={loaded} />
        ) : (
          <PageTop title="Attendance report" detail="There is no location yet." />
        )
      }
    </Loaded>
  )
}

function Attendance({ houses }: { houses: Facility[] }) {
  const { chosen, choose } = useChoices()
  const house = chosenHouse(houses, chosen('house'))
  const thisMonth = monthOf(todayAt(houses, house?.id))
  const asked = chosen('month')
  const month = asked && isMonth(asked) ? asked : thisMonth
  const load = useLoad(getAttendance(house?.id ?? '', month))

  return (
    <>
      <PageTop
        title="Attendance report"
        detail="Who was planned and who worked, to compare with the timesheet."
      >
        <ButtonLink to={`/schedule?house=${house?.id ?? ''}`}>Back to the schedule</ButtonLink>
        <Button variant="outline" onClick={() => window.print()}>
          Print
        </Button>
      </PageTop>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 print:hidden">
        <HouseFilter
          houses={houses}
          value={house?.id ?? null}
          onChange={(id) => choose({ house: id })}
        />
        <Stepper
          unit="month"
          onPrevious={() => choose({ month: moveMonth(month, -1) })}
          onNext={() => choose({ month: moveMonth(month, 1) })}
        >
          <p aria-live="polite" className="min-w-44 text-center font-semibold">
            {longMonth(month)}
          </p>
        </Stepper>
      </div>
      <Loaded load={load}>
        {({ facility, shifts }) =>
          shifts.length === 0 ? (
            <p>{`Nobody was on the schedule of ${facility.name} in ${longMonth(month)}.`}</p>
          ) : (
            <section className={cn(cardClassName, 'overflow-clip print:border-0 print:shadow-none')}>
              <h2 className="px-5 py-3 text-xl font-semibold">
                {`${facility.name}, ${longMonth(month)}`}
              </h2>
              <AttendanceTable shifts={shifts} />
            </section>
          )
        }
      </Loaded>
    </>
  )
}

const COLUMNS = ['Shift', 'Planned', 'Worked', 'Did not work']

/**
 * The three lists of names share the width equally, so a long "instead of" never squeezes
 * the others. On a phone each shift is a block, with the name of the column before each cell.
 */
function AttendanceTable({ shifts }: { shifts: ScheduledShift[] }) {
  return (
    <table className="w-full table-fixed border-collapse text-left max-md:block">
      <colgroup>
        <col className="w-24" />
        <col />
        <col />
        <col />
      </colgroup>
      <thead className="max-md:hidden">
        <tr className="border-t bg-muted">
          {COLUMNS.map((column) => (
            <th key={column} scope="col" className="px-3 py-2 font-semibold first:pl-5">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="max-md:block">
        {shifts.map((scheduled) => {
          const { shift, day, people } = scheduled
          const unmarked = people.filter(({ worked }) => worked === null)

          return (
            <tr
              key={`${day} ${shift.id}`}
              className="border-t align-top break-inside-avoid max-md:block max-md:py-3"
            >
              <th
                scope="row"
                className="px-5 py-2.5 text-left font-semibold max-md:block max-md:py-0.5 md:pr-3"
              >
                <span className="block whitespace-nowrap">{weekdayAndNumber(day)}</span>
                <span className="block font-normal wrap-anywhere">{shift.name}</span>
              </th>
              <Cell label="Planned">
                {people
                  .filter(({ planned }) => planned)
                  .map(({ staffMember }) => nameOf(staffMember))}
              </Cell>
              <Cell label="Worked">
                {[
                  ...people
                    .filter(({ worked }) => worked === true)
                    .map(({ staffMember, replacesId }) => {
                      const replaced = people.find(({ id }) => id === replacesId)

                      return replaced
                        ? `${nameOf(staffMember)}, instead of ${nameOf(replaced.staffMember)}`
                        : nameOf(staffMember)
                    }),
                  ...unmarked.map(({ staffMember }) => `${nameOf(staffMember)}: not marked yet`),
                ]}
              </Cell>
              <Cell label="Did not work">
                {people
                  .filter(({ worked }) => worked === false)
                  .map(({ staffMember }) => nameOf(staffMember))}
              </Cell>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function Cell({ label, children }: { label: string; children: string[] }) {
  return (
    <td
      className={cn(
        'px-5 py-2.5 max-md:block max-md:py-0.5 md:px-3',
        children.length === 0 && 'max-md:hidden',
      )}
    >
      <span className="font-semibold text-muted-foreground md:hidden">{`${label}: `}</span>
      {children.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </td>
  )
}
