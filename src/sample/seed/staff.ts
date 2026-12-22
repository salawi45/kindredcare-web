import type { EducationLevel } from '@/api/staff'
import { addDays, type Day } from '@/lib/days'
import { idOf } from '@/sample/ids'
import { ADMIN, AGENT } from '@/sample/seed/accounts'
import { addSampleDocument } from '@/sample/seed/documents'
import { HOUSE_1, HOUSE_2 } from '@/sample/seed/houses'
import type { Store } from '@/sample/store'

const POSITIONS = [
  'Admission coordinator',
  'Alternate assisted living manager',
  'Assisted living manager',
  'Care manager',
  'CNA',
  'Delegating nurse',
  'Lead CNA',
  'Marketing',
  'Medication technician',
]

const CERTIFICATIONS = [
  'Assisted living manager license',
  'Certified medication technician (CMT)',
  'Certified nursing assistant I (CNA-I)',
  'CPR (with hands-on part)',
  'Dementia care certificate',
  'First aid',
  'Food safety certificate',
  'Registered nurse (RN)',
]

export const CPR = certificationTypeId('CPR (with hands-on part)')
export const FIRST_AID = certificationTypeId('First aid')

/** The positions that give care to residents. */
export const CARE_POSITIONS = ['Care manager', 'CNA', 'Lead CNA', 'Medication technician'].map(
  positionId,
)

interface Person {
  first: string
  last: string
  position: string | null
  houses: string[]
  /** Hired so many days ago. */
  hired: number
  left?: number
  /** CPR and first aid run out in so many days. Negative: that long ago. */
  cpr?: number
  firstAid?: number
  other?: [type: string, days: number]
  education?: [EducationLevel, string | null]
}

/** Fifteen people. The order gives them their numbers. */
const PEOPLE: Person[] = [
  { first: 'Nora', last: 'Sample', position: 'Assisted living manager', houses: [HOUSE_1, HOUSE_2], hired: 1420, cpr: 210, firstAid: 210, other: ['Assisted living manager license', 320], education: ['bachelor', 'Example State College'] },
  { first: 'Priya', last: 'Example', position: 'Delegating nurse', houses: [HOUSE_1, HOUSE_2], hired: 980, cpr: 400, other: ['Registered nurse (RN)', 250], education: ['bachelor', 'Sample School of Nursing'] },
  { first: 'Marcus', last: 'Fictional', position: 'Care manager', houses: [HOUSE_1], hired: 760, cpr: 52, firstAid: 300, education: ['associate', 'Example Community College'] },
  { first: 'Tessa', last: 'Placeholder', position: 'Lead CNA', houses: [HOUSE_1], hired: 690, cpr: 180, firstAid: 24, other: ['Certified nursing assistant I (CNA-I)', 410], education: ['high_school', null] },
  { first: 'Jonah', last: 'Demo', position: 'Lead CNA', houses: [HOUSE_2], hired: 610, cpr: 722, firstAid: 280, other: ['Certified nursing assistant I (CNA-I)', 78], education: ['trade_certificate', 'Sample Training Center'] },
  { first: 'Lena', last: 'Invented', position: 'CNA', houses: [HOUSE_1], hired: 520, cpr: 85, firstAid: 85, other: ['Certified nursing assistant I (CNA-I)', 300], education: ['high_school', null] },
  { first: 'Omar', last: 'Specimen', position: 'CNA', houses: [HOUSE_1], hired: 455, cpr: -9, firstAid: 140, other: ['Certified nursing assistant I (CNA-I)', 200], education: ['some_college', 'Example Community College'] },
  { first: 'Ruth', last: 'Pretend', position: 'CNA', houses: [HOUSE_2], hired: 400, cpr: 330, firstAid: 330, other: ['Certified nursing assistant I (CNA-I)', 160], education: ['high_school', null] },
  { first: 'Caleb', last: 'Madeup', position: 'CNA', houses: [HOUSE_2], hired: 340, cpr: -31, firstAid: 61, other: ['Certified nursing assistant I (CNA-I)', 390], education: ['high_school', null] },
  { first: 'Ines', last: 'Imaginary', position: 'CNA', houses: [HOUSE_1], hired: 19, cpr: 640, firstAid: 640, other: ['Certified nursing assistant I (CNA-I)', 500], education: ['trade_certificate', 'Sample Training Center'] },
  { first: 'Theo', last: 'Testcase', position: 'Medication technician', houses: [HOUSE_1], hired: 295, cpr: 435, firstAid: 435, other: ['Certified medication technician (CMT)', 27], education: ['some_college', null] },
  { first: 'Gwen', last: 'Mockup', position: 'Medication technician', houses: [HOUSE_2], hired: 240, cpr: 490, firstAid: 490, other: ['Certified medication technician (CMT)', 380], education: ['associate', 'Example Community College'] },
  { first: 'Felix', last: 'Sample', position: 'Medication technician', houses: [HOUSE_2], hired: 205, cpr: 525, firstAid: 12, other: ['Certified medication technician (CMT)', 525], education: ['high_school', null] },
  { first: 'Dana', last: 'Example', position: null, houses: [HOUSE_1], hired: 6, education: ['associate', 'Example State College'] },
  { first: 'Hugo', last: 'Placeholder', position: 'CNA', houses: [HOUSE_2], hired: 470, left: 5, cpr: 230, firstAid: 230, other: ['Certified nursing assistant I (CNA-I)', 230], education: ['high_school', null] },
]

/** The certificate someone had before the one above: whose, which, and when it ran out. */
const RENEWED: [person: number, type: string, expired: number][] = [
  [3, 'CPR (with hands-on part)', -650],
  [8, 'First aid', -390],
  // Renewed a week ago. Nobody marked its entry done yet, so it is late (D-069).
  [5, 'CPR (with hands-on part)', -4],
]

/** The CPR certificate that was renewed and whose entry is still open. */
export const RENEWED_NOT_MARKED = idOf('certification', 5, 'CPR (with hands-on part)', 'before')

export function staffId(number: number): string {
  return idOf('staff', number)
}

export function positionId(name: string): string {
  return idOf('position', name)
}

function certificationTypeId(name: string): string {
  return idOf('certification type', name)
}

export function seedStaff(store: Store, today: Day): void {
  const listed = '2025-01-06T15:00:00Z'
  for (const name of POSITIONS) {
    store.positions.push({ id: positionId(name), name, active: true, createdAt: listed })
  }
  for (const name of CERTIFICATIONS) {
    store.certificationTypes.push({
      id: certificationTypeId(name),
      name,
      active: true,
      createdAt: listed,
    })
  }

  store.users.push(
    { id: ADMIN, email: 'admin@example.test', role: 'administrator', active: true, mustChangePassword: false, createdAt: listed },
    { id: AGENT, email: 'agent@example.test', role: 'agent', active: true, mustChangePassword: false, createdAt: listed },
    { id: idOf('user', 3), email: 'nurse@example.test', role: 'administrator', active: true, mustChangePassword: false, createdAt: listed },
    { id: idOf('user', 4), email: 'former@example.test', role: 'agent', active: false, mustChangePassword: false, createdAt: listed },
    // Nobody's yet, to link to someone.
    { id: idOf('user', 5), email: 'caregiver@example.test', role: 'agent', active: true, mustChangePassword: false, createdAt: listed },
  )
  const accounts: Record<number, string> = {
    1: ADMIN,
    2: idOf('user', 3),
    6: AGENT,
    15: idOf('user', 4),
  }

  PEOPLE.forEach((person, index) => addPerson(store, today, person, index + 1, accounts))
  addSensitive(store, today)
}

function addPerson(
  store: Store,
  today: Day,
  person: Person,
  number: number,
  accounts: Record<number, string>,
): void {
  const id = staffId(number)
  const hireDate = addDays(today, -person.hired)
  store.staff.push({
    id,
    firstName: person.first,
    lastName: person.last,
    workEmail: `${person.first}.${person.last}@example.test`.toLowerCase(),
    workPhone: `555-01${String(number).padStart(2, '0')}`,
    hireDate,
    separationDate: person.left === undefined ? null : addDays(today, -person.left),
    accountId: accounts[number] ?? null,
    createdAt: `${hireDate}T14:00:00Z`,
  })
  for (const house of person.houses) {
    store.houseAssignments.push({
      id: idOf('house assignment', number, house),
      staffMemberId: id,
      targetId: house,
      startedOn: hireDate,
      endedOn: null,
    })
  }
  if (person.position) {
    // Someone who was promoted, so a page shows a position with an end.
    const promoted = number === 4 ? addDays(today, -200) : hireDate
    if (number === 4) {
      store.positionAssignments.push({
        id: idOf('position assignment', number, 'before'),
        staffMemberId: id,
        targetId: positionId('CNA'),
        startedOn: hireDate,
        endedOn: addDays(promoted, -1),
      })
    }
    store.positionAssignments.push({
      id: idOf('position assignment', number),
      staffMemberId: id,
      targetId: positionId(person.position),
      startedOn: promoted,
      endedOn: null,
    })
  }

  const certificates: [string, number | undefined][] = [
    ['CPR (with hands-on part)', person.cpr],
    ['First aid', person.firstAid],
    [person.other?.[0] ?? '', person.other?.[1]],
  ]
  for (const [type, days] of certificates) {
    if (days === undefined) continue
    const expiresOn = addDays(today, days)
    store.certifications.push({
      id: idOf('certification', number, type),
      staffMemberId: id,
      typeId: certificationTypeId(type),
      issuedOn: addDays(expiresOn, -730),
      expiresOn,
    })
  }
  for (const [, type, expired] of RENEWED.filter(([person]) => person === number)) {
    const expiresOn = addDays(today, expired)
    store.certifications.push({
      id: idOf('certification', number, type, 'before'),
      staffMemberId: id,
      typeId: certificationTypeId(type),
      issuedOn: addDays(expiresOn, -730),
      expiresOn,
    })
  }
  if (person.education) {
    store.education.push({
      id: idOf('education', number),
      staffMemberId: id,
      level: person.education[0],
      institution: person.education[1],
    })
  }

  const papers = ['Application', 'Interview', 'Reference check', 'Signed job description', 'Emergency contact']
  // The newest person's papers are still coming in.
  for (const type of number === 14 ? papers.slice(0, 2) : papers) {
    addSampleDocument(store, `staff:${id}`, type, addDays(hireDate, 1))
  }
}

/** What only administrators see (D-061, D-068): it lets the two roles be compared. */
function addSensitive(store: Store, today: Day): void {
  for (const number of [3, 6, 7, 9]) {
    const id = staffId(number)
    addSampleDocument(store, `staff:${id}`, 'TB screening', addDays(today, -300 + number))
    addSampleDocument(store, `staff:${id}`, 'Physical exam', addDays(today, -290 + number))
  }

  const warning = idOf('warning', 1)
  store.warnings.push({
    id: warning,
    staffMemberId: staffId(7),
    kind: 'written_warning',
    givenOn: addDays(today, -48),
  })
  addSampleDocument(store, `warning:${warning}`, 'Warning or probation letter', addDays(today, -48))

  store.finalNotes.set(staffId(15), {
    body: 'Moved to another state. Left on good terms, with two weeks of notice.',
    updatedAt: `${addDays(today, -5)}T20:10:00Z`,
    updatedById: ADMIN,
  })
}
