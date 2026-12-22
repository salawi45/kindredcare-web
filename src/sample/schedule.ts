import type { ScheduledShift, ShiftAssignment, ShiftPlan } from '@/api/planned'
import { addDays, daysBetween, longDay, type Day } from '@/lib/days'
import { byLastName, nameOf } from '@/lib/people'
import { hoursOf } from '@/lib/hours'
import { housesOf } from '@/sample/obligations'
import { employedOn } from '@/sample/routes/staff'
import { TIME_ZONE } from '@/sample/seed/houses'
import { CARE_POSITIONS, CPR } from '@/sample/seed/staff'
import type { ShiftAssignmentRow, StaffRow, StayRow, Store } from '@/sample/store'
import { byId, hospitalSince, named, residentName, staffName } from '@/sample/views'

type ShiftRow = Store['shifts'][number]

const FAR = '9999-12-31'

/** Whether the shift of a day has started, by the clock of the house. */
export function hasStarted(shift: ShiftRow, day: Day): boolean {
  const now = new Date().toLocaleString('sv-SE', { timeZone: TIME_ZONE })

  return `${day} ${shift.startsAt}` <= now.slice(0, 16)
}

/** When a shift starts and ends, in minutes from the same moment for every shift. */
function minutes(shift: ShiftRow, day: Day): [from: number, to: number] {
  const at = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
  const start = daysBetween('2020-01-01', day) * 24 * 60

  return [start + at(shift.startsAt), start + at(shift.endsAt) + (shift.endsNextDay ? 24 * 60 : 0)]
}

/** The people on a shift, without those taken off it. */
export function rowsOf(store: Store, shiftId: string, day: Day): ShiftAssignmentRow[] {
  return store.shiftAssignments.filter(
    (row) => row.shiftId === shiftId && row.worksOn === day && !row.voided,
  )
}

/** Another shift this person is on at some of the same hours, in any house. */
export function overlapping(
  store: Store,
  staffId: string,
  shift: ShiftRow,
  day: Day,
): ShiftAssignmentRow | undefined {
  const [from, to] = minutes(shift, day)

  return store.shiftAssignments.find((row) => {
    if (row.voided || row.staffMemberId !== staffId || row.worked === false) return false
    const [otherFrom, otherTo] = minutes(byId(store.shifts, row.shiftId), row.worksOn)

    return from < otherTo && otherFrom < to
  })
}

/** Why someone can't be put on a shift, in words, or null. */
export function refusal(
  store: Store,
  person: StaffRow,
  shift: ShiftRow,
  day: Day,
): string | null {
  const name = nameOf(staffName(store, person.id))
  if (person.separationDate !== null && day > person.separationDate) {
    return `${name} is inactive. Their last day was ${longDay(person.separationDate)}.`
  }
  if (!employedOn(person, day)) return `${name} starts on ${longDay(person.hireDate)}.`

  const other = overlapping(store, person.id, shift, day)
  if (!other) return null
  if (other.shiftId === shift.id && other.worksOn === day) return `${name} is already on this shift.`
  const otherShift = byId(store.shifts, other.shiftId)
  const house = byId(store.facilities, otherShift.facilityId).name

  return `${name} is already on ${otherShift.name} at ${house} on ${longDay(other.worksOn)}, ${hoursOf(otherShift)}.`
}

/** The residents who live at a house on a day. */
export function residentsOn(store: Store, facilityId: string, day: Day): StayRow[] {
  return store.stays.filter(
    (stay) =>
      stay.facilityId === facilityId &&
      stay.admittedOn <= day &&
      (stay.endedOn ?? FAR) > day,
  )
}

/** Those who need a caregiver on a day: everyone who lives there, but not at the hospital. */
export function residentsInCare(store: Store, facilityId: string, day: Day): StayRow[] {
  return residentsOn(store, facilityId, day).filter(({ id }) => !hospitalSince(store, id, day))
}

function assignmentView(store: Store, row: ShiftAssignmentRow): ShiftAssignment {
  const person = byId(store.staff, row.staffMemberId)
  const positions = store.positionAssignments.filter(
    ({ staffMemberId, startedOn, endedOn }) =>
      staffMemberId === row.staffMemberId &&
      startedOn <= row.worksOn &&
      (endedOn ?? FAR) >= row.worksOn,
  )

  return {
    id: row.id,
    staffMember: staffName(store, row.staffMemberId),
    positions: positions.map(({ targetId }) => named(store.positions, targetId)),
    givesCare: positions.some(({ targetId }) => CARE_POSITIONS.includes(targetId)),
    houses: housesOf(store, row.staffMemberId, row.worksOn).map((id) =>
      named(store.facilities, id),
    ),
    inactive: person.separationDate !== null && row.worksOn > person.separationDate,
    planned: row.planned,
    worked: row.worked,
    replacesId: store.shiftAssignments.some(({ id, voided }) => id === row.replacesId && !voided)
      ? row.replacesId
      : null,
  }
}

/** Expected on the shift, or came: neither inactive nor marked as not having worked. */
const isThere = ({ inactive, worked }: ShiftAssignment) => !inactive && worked !== false

export function scheduledShift(store: Store, shift: ShiftRow, day: Day): ScheduledShift {
  const rows = rowsOf(store, shift.id, day)
  const people = rows
    .map((row) => assignmentView(store, row))
    .sort(
      (a, b) =>
        Number(b.planned) - Number(a.planned) || byLastName(a.staffMember, b.staffMember),
    )
  const caregivers = people.filter((person) => isThere(person) && person.givesCare)
  const lookedAfter = rows
    .filter(({ id }) => caregivers.some((person) => person.id === id))
    .flatMap(({ residentIds }) => residentIds)
  const { id, name, startsAt, endsAt, endsNextDay, peopleNeeded } = shift

  return {
    shift: { id, name, startsAt, endsAt, endsNextDay, peopleNeeded },
    day,
    started: hasStarted(shift, day),
    people,
    caregivers: caregivers.length,
    hasCertificate: people
      .filter(isThere)
      .some(({ staffMember }) =>
        store.certifications.some(
          (row) =>
            row.staffMemberId === staffMember.id &&
            row.typeId === CPR &&
            (row.expiresOn ?? FAR) >= day,
        ),
      ),
    residentsWithoutCaregiver: residentsInCare(store, shift.facilityId, day).filter(
      ({ residentId }) => !lookedAfter.includes(residentId),
    ).length,
  }
}

export function shiftPlan(store: Store, shift: ShiftRow, day: Day): ShiftPlan {
  const scheduled = scheduledShift(store, shift, day)
  const caregivers = scheduled.people.filter((person) => isThere(person) && person.givesCare)
  const rows = rowsOf(store, shift.id, day).filter(({ id }) =>
    caregivers.some((person) => person.id === id),
  )

  return {
    ...scheduled,
    facility: named(store.facilities, shift.facilityId),
    residents: residentsOn(store, shift.facilityId, day)
      .map(({ id, residentId }) => {
        const atHospitalSince = hospitalSince(store, id, day)

        return {
          resident: residentName(store, residentId),
          room: roomOf(store, id, day),
          atHospitalSince,
          // Someone given to a caregiver before they left is nobody's while they are away.
          shiftAssignmentId: atHospitalSince
            ? null
            : (rows.find((row) => row.residentIds.includes(residentId))?.id ?? null),
        }
      })
      .sort((a, b) => byLastName(a.resident, b.resident)),
  }
}

function roomOf(store: Store, stayId: string, day: Day): string | null {
  const row = store.roomAssignments.find(
    ({ stayId: id, startedOn, endedOn }) =>
      id === stayId && startedOn <= day && (endedOn ?? FAR) > day,
  )
  if (!row) return null
  const room = byId(store.rooms, row.roomId)

  return room.beds > 1 ? `${room.name}, bed ${row.bed}` : room.name
}

/** The shifts of a house from one day to another. A retired one shows where it was used. */
export function shiftsBetween(
  store: Store,
  facilityId: string,
  from: Day,
  to: Day,
): ScheduledShift[] {
  const shifts = store.shifts
    .filter((shift) => shift.facilityId === facilityId)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  const scheduled: ScheduledShift[] = []
  for (let day = from; day <= to; day = addDays(day, 1)) {
    for (const shift of shifts) {
      if (shift.active || rowsOf(store, shift.id, day).length > 0) {
        scheduled.push(scheduledShift(store, shift, day))
      }
    }
  }

  return scheduled
}
