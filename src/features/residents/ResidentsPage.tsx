import { useRef, useState } from 'react'
import { listFacilities, type Facility } from '@/api/facilities'
import { getOccupancy } from '@/api/occupancy'
import type { Occupancy } from '@/api/planned'
import { listResidents, type ResidentSummary } from '@/api/residents'
import { Loaded } from '@/components/CardSection'
import { FormField } from '@/components/FormField'
import { HouseFilter } from '@/components/HouseFilter'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RowLink, RowList } from '@/components/RowLink'
import { Tag } from '@/components/Tag'
import { Button } from '@/components/ui/button'
import { ChipFilter } from '@/components/ui/chip-filter'
import { Input } from '@/components/ui/input'
import { bedsByResident } from '@/features/residents/beds'
import { useChoices } from '@/hooks/useChoices'
import { together, useLoad } from '@/hooks/useLoad'
import { shortDay, type Day } from '@/lib/days'
import { shows } from '@/lib/features'
import { todayAt } from '@/lib/houses'
import { nameMatches, nameOf } from '@/lib/people'
import { count } from '@/lib/words'

const NONE: Occupancy[] = []

export function ResidentsPage() {
  const load = together(useLoad(listResidents()), useLoad(listFacilities()))

  return (
    <>
      <PageTop title="Residents">
        {shows('notes') && <ButtonLink to="/residents/notes">Notes of the day</ButtonLink>}
        {shows('rooms-and-beds') && (
          <ButtonLink to="/residents/rooms">Rooms and beds</ButtonLink>
        )}
        <ButtonLink to="/residents/new" variant="default">
          Add resident
        </ButtonLink>
      </PageTop>
      <Loaded load={load}>
        {([residents, houses]) => <ResidentList residents={residents} houses={houses} />}
      </Loaded>
    </>
  )
}

const WHO = [
  { value: 'here', label: 'Living here' },
  { value: 'past', label: 'Past residents' },
] as const

type Who = (typeof WHO)[number]['value']

/** The search stays in memory: it holds a name, so the address never has it. */
function ResidentList({ residents, houses }: { residents: ResidentSummary[]; houses: Facility[] }) {
  const searchRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [who, setWho] = useState<Who>('here')
  const { chosen, choose } = useChoices()
  const house = chosen('house')
  const today = todayAt(houses, house)
  const { result: rooms } = useLoad(shows('rooms-and-beds') ? getOccupancy(today) : null)
  const beds = bedsByResident(rooms?.ok ? rooms.data : NONE)
  const matches = residents.filter(
    (resident) =>
      nameMatches(resident, search) &&
      (who === 'past'
        ? resident.openStay === null
        : resident.openStay !== null &&
          (house === null || resident.openStay.facility.id === house)),
  )

  function showAll() {
    setSearch('')
    setWho('here')
    choose({ house: null })
    // The button goes away with the press, and must not take the focus with it.
    searchRef.current?.focus()
  }

  return (
    <>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="min-w-64 flex-1">
          <FormField label="Search by name">
            {(control) => (
              <Input
                {...control}
                ref={searchRef}
                type="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            )}
          </FormField>
        </div>
        {who === 'here' && (
          <HouseFilter
            houses={houses}
            value={house}
            onChange={(id) => choose({ house: id })}
            withAll
          />
        )}
        <ChipFilter aria-label="Who" options={WHO} value={who} onValueChange={setWho} />
      </div>
      <p role="status" className={matches.length > 0 ? 'text-muted-foreground' : undefined}>
        {matches.length > 0 ? count(matches.length, 'resident') : 'No residents match.'}
      </p>
      {matches.length === 0 ? (
        residents.length > 0 && (
          <Button variant="outline" onClick={showAll}>
            Show all residents
          </Button>
        )
      ) : (
        <RowList>
          {matches.map((resident) => (
            <li key={resident.id}>
              <RowLink
                to={`/residents/${resident.id}`}
                title={nameOf(resident)}
                detail={whereAndSince(resident, beds.get(resident.id), today)}
                tags={resident.openStay === null && <Tag>Past resident</Tag>}
              />
            </li>
          ))}
        </RowList>
      )}
    </>
  )
}

/** "House I, Room 2, bed 1 · Moved in Dec 1, 2026" */
function whereAndSince(
  { openStay }: ResidentSummary,
  bed: string | undefined,
  today: Day,
): string {
  if (openStay === null) return 'No longer lives here'
  const { facility, admittedOn } = openStay
  const hasMovedIn = admittedOn <= today
  const room = shows('rooms-and-beds') && hasMovedIn ? `, ${bed ?? 'no room yet'}` : ''

  return `${facility.name}${room} · ${hasMovedIn ? 'Moved in' : 'Moves in'} ${shortDay(admittedOn)}`
}
