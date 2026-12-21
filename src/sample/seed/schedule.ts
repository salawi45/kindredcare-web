import { addDays, daysBetween, weekStart, type Day } from '@/lib/days'
import { idOf } from '@/sample/ids'
import { employedOn } from '@/sample/routes/staff'
import { hasStarted, overlapping, residentsOn } from '@/sample/schedule'
import { HOUSE_1, HOUSE_2, shiftId } from '@/sample/seed/houses'
import { residentId } from '@/sample/seed/residents'
import { staffId } from '@/sample/seed/staff'
import type { ShiftAssignmentRow, Store } from '@/sample/store'
import { byId } from '@/sample/views'

/** Each shift has a team of three. Two of them work and one is off, in turn. */
const TEAMS: { house: 1 | 2; night: boolean; people: [number, number, number] }[] = [
  { house: 1, night: false, people: [3, 6, 11] },
  { house: 1, night: true, people: [4, 7, 10] },
  { house: 2, night: false, people: [5, 8, 12] },
  { house: 2, night: true, people: [9, 13, 15] },
]
const HOUSE_1_NIGHTS = TEAMS[1].people
/** The one who left a few days ago, and is still on the schedule after their last day. */
const LEFT = staffId(15)

/** Two weeks behind, this one, and two ahead. */
export function seedSchedule(store: Store, today: Day): void {
  const from = addDays(weekStart(today), -14)
  const to = addDays(weekStart(today), 20)
  for (let day = from; day <= to; day = addDays(day, 1)) {
    for (const team of TEAMS) planShift(store, today, day, team)
  }
  addAbsences(store, today)
}

function offOn(day: Day): number {
  return ((daysBetween('2020-01-05', day) % 3) + 3) % 3
}

function planShift(store: Store, today: Day, day: Day, { house, night, people }: (typeof TEAMS)[number]) {
  const shift = shiftId(house, night)
  const facilityId = house === 1 ? HOUSE_1 : HOUSE_2
  const later = daysBetween(today, day) > 3
  const team = people
    .filter((_, index) => index !== offOn(day))
    .map(staffId)
    // From a few days ahead, someone of House I covers the nights of the one who left.
    .map((id) => (id === LEFT && later ? staffId(HOUSE_1_NIGHTS[offOn(day)]) : id))
    .filter((id) => id === LEFT || employedOn(byId(store.staff, id), day))
  // Nobody has thought yet of who looks after the newest resident tomorrow and the day after.
  const forgotten = (id: string) =>
    id === residentId(7) && [1, 2].includes(daysBetween(today, day)) && !night
  const residents = residentsOn(store, facilityId, day)
    .map((stay) => stay.residentId)
    .filter((id) => !forgotten(id))

  team.forEach((id, index) => {
    add(store, {
      id: idOf('shift assignment', shift, day, index),
      staffMemberId: id,
      shiftId: shift,
      worksOn: day,
      planned: true,
      // The shift of last night and the one of now are still to be marked.
      worked: daysBetween(day, today) >= (night ? 2 : 1) ? true : null,
      replacesId: null,
      residentIds: residents.filter((_, number) => number % team.length === index),
      voided: false,
    })
  })
}

function add(store: Store, row: ShiftAssignmentRow) {
  store.shiftAssignments.push(row)
}

/** Some people did not come. Most were replaced, and one was not. */
function addAbsences(store: Store, today: Day): void {
  const past = store.shiftAssignments.filter(
    (row) => row.worksOn < today && hasStarted(byId(store.shifts, row.shiftId), row.worksOn),
  )
  const left = byId(store.staff, LEFT).separationDate ?? today
  for (const row of past) {
    if (row.staffMemberId === LEFT && row.worksOn > left) replace(store, row, HOUSE_1_NIGHTS)
  }
  const missed = (days: number, shift: string) =>
    past.find((row) => row.worksOn === addDays(today, -days) && row.shiftId === shift)
  const twoDaysAgo = missed(2, shiftId(1, false))
  if (twoDaysAgo) replace(store, twoDaysAgo, TEAMS[0].people)
  const eightDaysAgo = missed(8, shiftId(2, false))
  if (eightDaysAgo) eightDaysAgo.worked = false
}

/** Marks someone as not having worked, with the first of these people who was free. */
function replace(store: Store, row: ShiftAssignmentRow, candidates: number[]): void {
  row.worked = false
  const shift = byId(store.shifts, row.shiftId)
  const free = candidates.map(staffId).find((id) => {
    const person = byId(store.staff, id)

    return (
      id !== row.staffMemberId &&
      employedOn(person, row.worksOn) &&
      !overlapping(store, id, shift, row.worksOn)
    )
  })
  if (!free) return
  add(store, {
    ...row,
    id: idOf('replacement', row.id),
    staffMemberId: free,
    planned: false,
    worked: true,
    replacesId: row.id,
  })
  row.residentIds = []
}
