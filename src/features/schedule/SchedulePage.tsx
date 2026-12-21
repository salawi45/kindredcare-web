import { useState } from 'react'
import { listFacilities, type Facility } from '@/api/facilities'
import type { ScheduleCopy } from '@/api/planned'
import { copySchedule, getSchedule } from '@/api/schedule'
import { Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { HouseFilter } from '@/components/HouseFilter'
import { Notice } from '@/components/Notice'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { DayStepper, Stepper } from '@/components/Stepper'
import { Button } from '@/components/ui/button'
import { useWeek } from '@/features/schedule/useWeek'
import { WeekTable } from '@/features/schedule/WeekTable'
import { useLoad } from '@/hooks/useLoad'
import { useSession } from '@/hooks/useSession'
import { addDays, dayRange, monthOf, weekdayAndDay, weekStart, type Day } from '@/lib/days'
import { nameOf } from '@/lib/people'
import { count } from '@/lib/words'

export function SchedulePage() {
  const houses = useLoad(listFacilities())

  if (houses.result?.ok && houses.result.data.length > 0) {
    return <HouseSchedule houses={houses.result.data} />
  }

  return (
    <>
      <PageTop title="Schedule" />
      <Loaded load={houses}>
        {() => <p>The schedule is made for each location, and there is none yet.</p>}
      </Loaded>
    </>
  )
}

function HouseSchedule({ houses }: { houses: Facility[] }) {
  const { isAdministrator } = useSession()
  const { house, today, day, from, to, choose, query } = useWeek(houses)
  const [copy, setCopy] = useState<{ into: Day; result: ScheduleCopy } | null>(null)
  const facilityId = house?.id ?? ''
  const week = useLoad(getSchedule(facilityId, from, to))
  const thisWeek = weekStart(today) === from

  function goTo(next: Day) {
    setCopy(null)
    choose({ day: next === today ? null : next })
  }

  return (
    <>
      <PageTop title="Schedule" detail="Choose a shift to change who is on it.">
        {isAdministrator && (
          <ButtonLink to={`/schedule/attendance?house=${facilityId}&month=${monthOf(day)}`}>
            Attendance report
          </ButtonLink>
        )}
        <ButtonLink to={`/schedule/print?${query}`}>Print the week</ButtonLink>
        <ConfirmAction
          key={`${facilityId} ${from}`}
          label="Copy the week before"
          question="Copy the week before into this one?"
          consequence={`The people of ${dayRange(addDays(from, -7), addDays(from, -1))} are put on the same shifts of ${dayRange(from, to)}, with the residents they look after. Whoever is on this week already stays.`}
          confirmLabel="Copy"
          workingLabel="Copying…"
          request={() => copySchedule(facilityId, addDays(from, -7), from)}
          onDone={(result) => {
            setCopy({ into: from, result })
            week.refresh()
          }}
        />
      </PageTop>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <HouseFilter
          houses={houses}
          value={facilityId}
          onChange={(id) => {
            setCopy(null)
            choose({ house: id })
          }}
        />
        <div className="flex flex-wrap items-center gap-2 max-md:hidden">
          <Stepper
            unit="week"
            onPrevious={() => goTo(addDays(day, -7))}
            onNext={() => goTo(addDays(day, 7))}
          >
            <p aria-live="polite" className="min-w-52 text-center font-semibold">
              {dayRange(from, to)}
            </p>
          </Stepper>
          {!thisWeek && (
            <Button variant="ghost" onClick={() => goTo(today)}>
              This week
            </Button>
          )}
        </div>
        {/* A phone shows one day of the week at a time. */}
        <div className="md:hidden">
          <DayStepper day={day} today={today} onChange={goTo} />
        </div>
      </div>
      {copy?.into === from && <CopyNotice {...copy.result} />}
      <Loaded load={week}>
        {(schedule) => <WeekTable schedule={schedule} day={day} today={today} />}
      </Loaded>
    </>
  )
}

const REASONS = {
  inactive: 'not employed that day',
  other_shift: 'on another shift at the same hours',
  retired_shift: 'the shift is retired',
}

function CopyNotice({ copied, leftOut }: ScheduleCopy) {
  return (
    <Notice>
      <p>
        {copied === 0
          ? 'Nobody was added. Everyone from the week before is on this week already, or can’t be.'
          : `${count(copied, 'shift')} filled from the week before.`}
      </p>
      {leftOut.length > 0 && (
        <>
          <p className="mt-2 font-semibold">Left out:</p>
          <ul>
            {leftOut.map(({ staffMember, shift, day, reason }) => (
              <li key={`${staffMember.id} ${shift.id} ${day}`}>
                {`${nameOf(staffMember)}, ${weekdayAndDay(day)}, ${shift.name}: ${REASONS[reason]}`}
              </li>
            ))}
          </ul>
        </>
      )}
    </Notice>
  )
}
