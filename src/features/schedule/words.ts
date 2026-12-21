import type { ScheduledShift, ShiftAssignment } from '@/api/planned'
import type { StaffMember } from '@/api/staff'
import type { Option } from '@/components/RecordForm'
import type { Day } from '@/lib/days'
import { byLastName, nameOf } from '@/lib/people'
import { listOf } from '@/lib/words'

/** "From House II", for someone who isn't assigned to the house of the shift. */
export function otherHouse({ houses }: ShiftAssignment, facilityId: string): string | null {
  if (houses.some(({ id }) => id === facilityId)) return null

  return houses.length === 0
    ? 'Not assigned to a location'
    : `From ${listOf(houses.map(({ name }) => name))}`
}

/** Who can be put on a shift: people employed that day who aren't on it, by house. */
export function peopleToAdd(
  staff: StaffMember[],
  { day, people }: ScheduledShift,
  house: { id: string; name: string },
): { label: string; options: Option[] }[] {
  const already = people.map(({ staffMember }) => staffMember.id)
  const offered = staff
    .filter(
      ({ id, hireDate, separationDate }) =>
        !already.includes(id) &&
        separationDate === null &&
        hireDate <= day,
    )
    .sort(byLastName)
  const here = offered.filter((person) => housesOn(person, day).includes(house.id))
  const elsewhere = offered.filter((person) => !here.includes(person))

  return [
    { label: house.name, options: here.map(optionFor) },
    { label: 'Other locations', options: elsewhere.map(optionFor) },
  ].filter(({ options }) => options.length > 0)
}

function housesOn({ facilityAssignments }: StaffMember, day: Day): string[] {
  return facilityAssignments
    .filter(({ startedOn, endedOn }) => startedOn <= day && (endedOn === null || endedOn >= day))
    .map(({ facility }) => facility.id)
}

/** "Marcus Fictional, Care manager" */
function optionFor(person: StaffMember): Option {
  const positions = person.positionAssignments
    .filter(({ current }) => current)
    .map(({ position }) => position.name)

  return { value: person.id, label: [nameOf(person), ...positions].join(', ') }
}
