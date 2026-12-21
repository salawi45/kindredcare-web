import { useRef, useState } from 'react'
import { listFacilities, type Facility } from '@/api/facilities'
import { listStaff, type Certification, type StaffMember } from '@/api/staff'
import { Loaded } from '@/components/CardSection'
import { FormField } from '@/components/FormField'
import { HouseFilter } from '@/components/HouseFilter'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RowLink, RowList } from '@/components/RowLink'
import { Tag } from '@/components/Tag'
import { Button } from '@/components/ui/button'
import { ChipFilter } from '@/components/ui/chip-filter'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { expiryText } from '@/features/staff/words'
import { useChoices } from '@/hooks/useChoices'
import { together, useLoad } from '@/hooks/useLoad'
import { shortDay } from '@/lib/days'
import { nameMatches, nameOf } from '@/lib/people'
import { count, listOf } from '@/lib/words'

export function StaffPage() {
  const load = together(useLoad(listStaff()), useLoad(listFacilities()))

  return (
    <>
      <PageTop title="Staff">
        <ButtonLink to="/staff/positions">Positions</ButtonLink>
        <ButtonLink to="/staff/certification-types">Certification types</ButtonLink>
        <ButtonLink to="/staff/new" variant="default">
          Add staff member
        </ButtonLink>
      </PageTop>
      <Loaded load={load}>
        {([staff, houses]) => <StaffList staff={staff} houses={houses} />}
      </Loaded>
    </>
  )
}

const STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'separated', label: 'Inactive' },
] as const

type Status = (typeof STATUSES)[number]['value']

/** The search stays in memory: it holds a name, so the address never has it. */
function StaffList({ staff, houses }: { staff: StaffMember[]; houses: Facility[] }) {
  const searchRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<Status>('active')
  const { chosen, choose } = useChoices()
  const house = chosen('house')
  const position = chosen('position') ?? ''
  const positions = positionsOf(staff)
  const matches = staff.filter(
    (person) =>
      person.status === status &&
      nameMatches(person, search) &&
      (house === null ||
        latest(person, person.facilityAssignments).some(({ facility }) => facility.id === house)) &&
      (position === '' ||
        latest(person, person.positionAssignments).some((item) => item.position.id === position)),
  )

  function showAll() {
    setSearch('')
    setStatus('active')
    choose({ house: null, position: null })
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
        <div className="min-w-56">
          <FormField label="Position">
            {(control) => (
              <NativeSelect
                {...control}
                value={position}
                onChange={(event) => choose({ position: event.target.value })}
              >
                <option value="">All positions</option>
                {positions.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <HouseFilter
          houses={houses}
          value={house}
          onChange={(id) => choose({ house: id })}
          withAll
        />
        <ChipFilter
          aria-label="Status"
          options={STATUSES}
          value={status}
          onValueChange={setStatus}
        />
      </div>
      <p role="status" className={matches.length > 0 ? 'text-muted-foreground' : undefined}>
        {matches.length > 0
          ? count(matches.length, 'staff member')
          : 'No staff members match.'}
      </p>
      {matches.length === 0 ? (
        staff.length > 0 && (
          <Button variant="outline" onClick={showAll}>
            Show all active staff
          </Button>
        )
      ) : (
        <RowList>
          {matches.map((person) => (
            <li key={person.id}>
              <RowLink
                to={`/staff/${person.id}`}
                title={nameOf(person)}
                detail={workOf(person)}
                tags={<StaffTags person={person} />}
              />
            </li>
          ))}
        </RowList>
      )}
    </>
  )
}

function StaffTags({ person }: { person: StaffMember }) {
  const { separationDate, positionAssignments, certifications } = person
  if (separationDate !== null) return <Tag>{`Inactive since ${shortDay(separationDate)}`}</Tag>
  const hasPosition = positionAssignments.some(({ current }) => current)
  const expired = notRenewed(certifications)
  if (hasPosition && !expired) return null

  return (
    <span className="flex flex-wrap gap-2 md:justify-end">
      {!hasPosition && <Tag tone="alert">No position</Tag>}
      {expired && <Tag tone="alert">{expiryText(expired)}</Tag>}
    </span>
  )
}

/** A date that has passed, with no later certificate of the same type. */
function notRenewed(certifications: Certification[]): Certification | undefined {
  return certifications.find(
    ({ expired, type }) =>
      expired && !certifications.some((other) => other.type.id === type.id && !other.expired),
  )
}

/** What they have now, or had on their last day. */
function latest<Item extends { current: boolean; endedOn: string | null }>(
  { separationDate }: StaffMember,
  items: Item[],
): Item[] {
  return items.filter(({ current, endedOn }) =>
    separationDate === null ? current : endedOn === null || endedOn >= separationDate,
  )
}

/** "CNA and CMT · House I and House II" */
function workOf(person: StaffMember): string {
  const positions = latest(person, person.positionAssignments).map(({ position }) => position.name)
  const houses = latest(person, person.facilityAssignments).map(({ facility }) => facility.name)

  return [listOf(positions), listOf(houses)].filter(Boolean).join(' · ') || 'No location yet'
}

/** The positions someone has or had, by name. */
function positionsOf(staff: StaffMember[]): { id: string; name: string }[] {
  const positions = new Map<string, { id: string; name: string }>()
  for (const { positionAssignments } of staff) {
    for (const { position } of positionAssignments) positions.set(position.id, position)
  }

  return [...positions.values()].sort((a, b) => a.name.localeCompare(b.name))
}
