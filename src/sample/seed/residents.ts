import type { ContactAuthority } from '@/api/planned'
import type { Stay } from '@/api/residents'
import { addDays, type Day } from '@/lib/days'
import { idOf } from '@/sample/ids'
import { ADMIN, AGENT } from '@/sample/seed/accounts'
import { addSampleDocument } from '@/sample/seed/documents'
import { HOUSE_1, HOUSE_2, roomId } from '@/sample/seed/houses'
import type { Store } from '@/sample/store'

interface Person {
  first: string
  last: string
  called?: string
  born: Day
  house: 1 | 2
  room: number
  bed?: 2
  /** Moved in so many days ago. */
  since: number
  kind?: Stay['kind']
  /** Moved out so many days ago. */
  left?: [days: number, reason: NonNullable<Stay['endReason']>]
  contacts: [name: string, relationship: string, authority: ContactAuthority | null][]
}

/** Fourteen people who live there, then two who did. The order gives them their numbers. */
const PEOPLE: Person[] = [
  { first: 'Adeline', last: 'Sample', called: 'Addie', born: '1938-04-12', house: 1, room: 1, since: 812, contacts: [['Joan Sample', 'Daughter', 'health_care_agent'], ['Peter Sample', 'Son', 'pays_bills']] },
  { first: 'Walter', last: 'Example', born: '1935-09-30', house: 1, room: 2, since: 640, contacts: [['Ellen Example', 'Wife', 'power_of_attorney']] },
  { first: 'Rose', last: 'Placeholder', born: '1941-01-22', house: 1, room: 2, bed: 2, since: 505, contacts: [['Martin Placeholder', 'Son', 'health_care_agent']] },
  { first: 'Harold', last: 'Demo', called: 'Hal', born: '1933-07-08', house: 1, room: 3, since: 398, contacts: [['Susan Demo', 'Daughter', 'power_of_attorney'], ['Alan Demo', 'Nephew', null]] },
  { first: 'Irene', last: 'Fictional', born: '1939-11-17', house: 1, room: 4, since: 266, contacts: [['Paul Fictional', 'Son', 'guardian']] },
  { first: 'Frank', last: 'Invented', born: '1944-03-05', house: 1, room: 5, since: 121, contacts: [['Carol Invented', 'Sister', null]] },
  { first: 'Mabel', last: 'Specimen', born: '1936-06-26', house: 1, room: 6, since: 12, contacts: [['Ruth Specimen', 'Daughter', 'health_care_agent']] },
  { first: 'Dorothy', last: 'Pretend', called: 'Dot', born: '1937-02-14', house: 2, room: 1, since: 730, contacts: [['Karen Pretend', 'Daughter', 'health_care_agent']] },
  { first: 'Leonard', last: 'Madeup', born: '1934-10-03', house: 2, room: 2, since: 566, contacts: [['Anne Madeup', 'Wife', 'power_of_attorney'], ['Tom Madeup', 'Son', 'pays_bills']] },
  { first: 'Grace', last: 'Imaginary', born: '1940-08-19', house: 2, room: 2, bed: 2, since: 477, contacts: [['Helen Imaginary', 'Niece', 'guardian']] },
  { first: 'Arthur', last: 'Testcase', born: '1931-12-01', house: 2, room: 3, since: 350, contacts: [['Diane Testcase', 'Daughter', 'health_care_agent']] },
  { first: 'Pearl', last: 'Mockup', born: '1943-05-29', house: 2, room: 5, since: 203, contacts: [['James Mockup', 'Son', 'power_of_attorney']] },
  { first: 'Eugene', last: 'Sample', called: 'Gene', born: '1938-03-11', house: 2, room: 6, since: 88, contacts: [['Linda Sample', 'Daughter', null]] },
  { first: 'Opal', last: 'Example', born: '1942-09-07', house: 2, room: 7, since: 26, kind: 'respite', contacts: [['Mark Example', 'Son', 'pays_bills']] },
  { first: 'Clara', last: 'Demo', born: '1932-01-15', house: 1, room: 6, since: 900, left: [118, 'transfer'], contacts: [['Nina Demo', 'Daughter', null]] },
  { first: 'Victor', last: 'Placeholder', born: '1936-04-24', house: 2, room: 4, since: 420, left: [57, 'discharge'], contacts: [['Lucy Placeholder', 'Daughter', null]] },
]

export function residentId(number: number): string {
  return idOf('resident', number)
}

export function stayId(number: number): string {
  return idOf('stay', number)
}

export function seedResidents(store: Store, today: Day): void {
  PEOPLE.forEach((person, index) => addPerson(store, today, person, index + 1))
  addDayNotes(store, today)
}

function addPerson(store: Store, today: Day, person: Person, number: number): void {
  const id = residentId(number)
  const stay = stayId(number)
  const admittedOn = addDays(today, -person.since)
  const endedOn = person.left ? addDays(today, -person.left[0]) : null
  store.residents.push({
    id,
    firstName: person.first,
    lastName: person.last,
    preferredName: person.called ?? null,
    dateOfBirth: person.born,
    createdAt: `${admittedOn}T13:00:00Z`,
  })
  store.stays.push({
    id: stay,
    residentId: id,
    facilityId: person.house === 1 ? HOUSE_1 : HOUSE_2,
    kind: person.kind ?? 'long_term',
    admittedOn,
    endedOn,
    endReason: person.left?.[1] ?? null,
  })

  // One person changed room, so their page shows both with their dates.
  const moved = number === 5 ? addDays(today, -94) : null
  if (moved) addRoom(store, `${number}-before`, stay, roomId(1, 7), 1, admittedOn, moved)
  addRoom(
    store,
    String(number),
    stay,
    roomId(person.house, person.room),
    person.bed ?? 1,
    moved ?? admittedOn,
    endedOn,
  )

  person.contacts.forEach(([name, relationship, authority], order) => {
    store.contacts.push({
      id: idOf('contact', number, order),
      residentId: id,
      name,
      relationship,
      phone: `555-01${String(20 + number * 3 + order).padStart(2, '0')}`,
      email: order === 0 ? `${name.toLowerCase().replace(' ', '.')}@example.test` : null,
      emergencyOrder: order + 1,
      authority,
    })
  })

  // The newest resident has no admission note yet: the page says so.
  if (number !== 14) {
    addNote(store, `admission-${number}`, stay, 'admission', admittedOn, ADMISSION[number % ADMISSION.length], admittedOn, ADMIN)
  }
  addSampleDocument(store, `resident:${id}`, 'Resident agreement', admittedOn)
  addSampleDocument(store, `resident:${id}`, 'Signed assessment', addDays(admittedOn, -6))
  if (number % 3 === 0) addSampleDocument(store, `resident:${id}`, 'MOLST form', admittedOn)
  if (number % 4 === 1) addSampleDocument(store, `resident:${id}`, 'Authority paper', admittedOn)
}

function addRoom(
  store: Store,
  key: string,
  stay: string,
  room: string,
  bed: 1 | 2,
  startedOn: Day,
  endedOn: Day | null,
): void {
  store.roomAssignments.push({
    id: idOf('room assignment', key),
    stayId: stay,
    roomId: room,
    bed,
    startedOn,
    endedOn,
  })
}

const ADMISSION = [
  'Arrived with family at 10 AM. Likes to be up early and to read by the window.',
  'Settled in well. Prefers a shower in the evening and tea at 4 PM.',
  'Came with a son and a favorite armchair, now by the window. Enjoys music after dinner.',
  'Quiet first day. Likes to walk in the garden before lunch.',
]

/** Resident, days from today, text, written by the agent or the administrator. */
const DAY_NOTES: [number: number, days: number, body: string, by: string][] = [
  [1, 0, 'Nail appointment at 2 PM. Her daughter drives and is back by 4 PM.', AGENT],
  [4, 0, 'His nephew visits after lunch. Have the card table ready.', AGENT],
  [7, 0, 'Asked for a softer pillow. One is in the linen closet.', AGENT],
  [8, 0, 'Birthday lunch with her family in the dining room at 12:30 PM.', ADMIN],
  [11, 0, 'Prefers a light dinner today: soup and toast.', AGENT],
  [2, 1, 'Haircut at 10 AM, here at the house.', AGENT],
  [9, 1, 'His wife picks him up at 11 AM. Back for dinner.', AGENT],
  [3, 2, 'Church visit at 9:30 AM, with a volunteer driver.', ADMIN],
  [12, 3, 'Video call with her son at 5 PM. Help her with the tablet.', AGENT],
  [1, -1, 'Good day. Finished her puzzle with Rose.', AGENT],
  [5, -1, 'Slept late and had breakfast at 10 AM.', AGENT],
  [13, -1, 'Went for a walk with his daughter before lunch.', AGENT],
  [6, -2, 'Sister called. She visits next week.', AGENT],
  [10, -3, 'Joined the music hour and stayed until the end.', AGENT],
]

function addDayNotes(store: Store, today: Day): void {
  for (const [number, days, body, by] of DAY_NOTES) {
    const day = addDays(today, days)
    const written = addDays(today, Math.min(days, 0) - (days >= 0 ? 1 : 0))
    addNote(store, `${number} ${days}`, stayId(number), 'day', day, body, written, by)
  }
}

function addNote(
  store: Store,
  key: string,
  stay: string,
  kind: 'admission' | 'day',
  day: Day,
  body: string,
  written: Day,
  writtenById: string,
): void {
  store.notes.push({
    id: idOf('note', key),
    stayId: stay,
    kind,
    day,
    body,
    writtenAt: `${written}T19:30:00Z`,
    writtenById,
    voided: false,
  })
}
