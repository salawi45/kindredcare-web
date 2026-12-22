import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import { listHouseNotes } from '@/api/notes'
import { getOccupancy } from '@/api/occupancy'
import type { HouseClosure, HouseDashboard, ObligationState } from '@/api/planned'
import { getSchedule } from '@/api/schedule'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { Tag } from '@/components/Tag'
import { buttonVariants } from '@/components/ui/button'
import { cardClassName } from '@/components/ui/card'
import { useLoad } from '@/hooks/useLoad'
import { freeBeds } from '@/lib/beds'
import { longMonth, type Day, type Month } from '@/lib/days'
import { hoursOf } from '@/lib/hours'
import { statusLabel, statusText } from '@/lib/houses'
import { entryName, STATE_LABELS, subjectName, whenText } from '@/lib/obligations'
import { calledName } from '@/lib/people'
import { factsOf, isThere, shiftAddress } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { count, listOf } from '@/lib/words'

interface HouseTodayProps {
  house: HouseDashboard
  /** Where it stands, when it is not open. */
  closure?: HouseClosure
  month: Month
  today: Day
}

/** One house: what is done and late, who is on shift, the free beds and the notes of the day. */
export function HouseToday({ house, closure, month, today }: HouseTodayProps) {
  const id = useId()
  const { facility } = house

  return (
    <section aria-labelledby={id} className="min-w-0 space-y-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id={id} className="text-2xl font-semibold">
            {facility.name}
          </h2>
          {closure && <Tag tone="strong">{statusLabel(closure.status)}</Tag>}
        </div>
        {closure && <p className="text-muted-foreground">{statusText(closure)}</p>}
      </div>
      <Counts house={house} month={month} />
      <OverdueCard house={house} />
      <ShiftsCard facilityId={facility.id} today={today} />
      <BedsCard facilityId={facility.id} today={today} />
      <NotesCard facilityId={facility.id} today={today} />
    </section>
  )
}

const COUNTED: Exclude<ObligationState, 'done'>[] = ['overdue', 'due', 'upcoming']

function Counts({ house, month }: { house: HouseDashboard; month: Month }) {
  const address = `/compliance?house=${house.facility.id}`

  return (
    <div className={cn(cardClassName, 'space-y-4 px-5 py-5')}>
      <p>
        <span className="block text-2xl font-semibold">
          {`${house.done} of ${count(house.total, 'item')} done`}
        </span>
        <span className="text-muted-foreground">{`In ${longMonth(month)}`}</span>
      </p>
      <ul className="grid grid-cols-3 gap-2">
        {COUNTED.map((state) => (
          <li key={state}>
            <Link
              to={`${address}&state=${state}`}
              className={cn(
                'flex min-h-touch flex-col items-center justify-center rounded-lg border px-2 py-2 text-center hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ring',
                state === 'overdue' && house.overdue > 0 && 'border-destructive text-destructive',
              )}
            >
              <span className="text-xl font-semibold">{house[state]}</span>{' '}
              <span className="text-[0.9rem] font-semibold">{STATE_LABELS[state]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function OverdueCard({ house }: { house: HouseDashboard }) {
  const { facility, overdue, firstOverdue } = house

  return (
    <CardSection
      title="Overdue"
      action={
        <MoreLink to={`/compliance?house=${facility.id}&state=overdue`} about={facility.name}>
          {overdue > firstOverdue.length ? `See all ${overdue}` : 'See the list'}
        </MoreLink>
      }
    >
      {firstOverdue.length === 0 ? (
        <CardText>Nothing is overdue.</CardText>
      ) : (
        <CardRows>
          {firstOverdue.map((entry) => (
            <CardRow
              key={entry.id}
              to={`/compliance/entries/${entry.id}`}
              title={entryName(entry)}
              detail={`${subjectName(entry)} · ${whenText(entry)}`}
            />
          ))}
        </CardRows>
      )}
    </CardSection>
  )
}

interface PartProps {
  facilityId: string
  today: Day
}

function ShiftsCard({ facilityId, today }: PartProps) {
  const load = useLoad(getSchedule(facilityId, today, today))

  return (
    <CardSection
      title="Today’s shifts"
      action={<MoreLink to={`/schedule?house=${facilityId}`}>See the week</MoreLink>}
    >
      <Loaded load={load} inCard>
        {({ shifts }) =>
          shifts.length === 0 ? (
            <CardText>This location has no shift yet.</CardText>
          ) : (
            <CardRows>
              {shifts.map((scheduled) => {
                const { shift, people } = scheduled
                const there = people.filter(isThere)
                const facts = factsOf(scheduled)

                return (
                  <CardRow
                    key={shift.id}
                    to={shiftAddress(facilityId, scheduled)}
                    title={`${shift.name}, ${hoursOf(shift)}`}
                    detail={
                      <>
                        <span className="block text-foreground">
                          {listOf(there.map(({ staffMember }) => calledName(staffMember))) ||
                            'Nobody yet'}
                        </span>
                        {facts.length > 0 && (
                          <span className="block text-[0.9rem] font-semibold">
                            {facts.join(' · ')}
                          </span>
                        )}
                      </>
                    }
                  />
                )
              })}
            </CardRows>
          )
        }
      </Loaded>
    </CardSection>
  )
}

function BedsCard({ facilityId, today }: PartProps) {
  const load = useLoad(getOccupancy(today, facilityId))

  return (
    <CardSection
      title="Free beds"
      action={<MoreLink to={`/residents/rooms?house=${facilityId}`}>See the rooms</MoreLink>}
    >
      <Loaded load={load} inCard>
        {(occupancies) => {
          const beds = occupancies.flatMap(freeBeds)

          return (
            <CardText>
              {beds.length === 0 ? (
                'No bed is free.'
              ) : (
                <p>{`${count(beds.length, 'bed')}: ${listOf(beds.map(({ label }) => label))}`}</p>
              )}
            </CardText>
          )
        }}
      </Loaded>
    </CardSection>
  )
}

function NotesCard({ facilityId, today }: PartProps) {
  const load = useLoad(listHouseNotes(facilityId, today))

  return (
    <CardSection
      title="Today’s notes"
      action={<MoreLink to={`/residents/notes?house=${facilityId}`}>See any day</MoreLink>}
    >
      <Loaded load={load} inCard>
        {(notes) =>
          notes.length === 0 ? (
            <CardText>No notes for today.</CardText>
          ) : (
            <CardRows>
              {notes.map((note) => (
                <CardRow
                  key={note.id}
                  to={`/residents/${note.resident.id}`}
                  title={calledName(note.resident)}
                  detail={<span className="text-foreground">{note.body}</span>}
                />
              ))}
            </CardRows>
          )
        }
      </Loaded>
    </CardSection>
  )
}

/** The page behind a card. */
function MoreLink({ to, about, children }: { to: string; about?: string; children: ReactNode }) {
  return (
    <Link to={to} className={cn(buttonVariants({ variant: 'ghost' }), '-mr-3 px-3')}>
      {children}
      {about && <span className="sr-only">{` for ${about}`}</span>}
    </Link>
  )
}
