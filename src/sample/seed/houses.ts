import type { DocumentType } from '@/api/planned'
import type { Store } from '@/sample/store'
import { idOf } from '@/sample/ids'

export const HOUSE_1 = idOf('house', 1)
export const HOUSE_2 = idOf('house', 2)
export const TIME_ZONE = 'America/New_York'

const ADDED = '2025-01-06T15:00:00Z'

/** Eight rooms each. One has two beds and one is no longer used, so each house has eight beds. */
export function seedHouses(store: Store): void {
  for (const [index, id] of [HOUSE_1, HOUSE_2].entries()) {
    const number = index + 1
    store.facilities.push({
      id,
      name: number === 1 ? 'House I' : 'House II',
      licenseNumber: `SAMPLE-000${number}`,
      licensedBeds: 8,
      address: `${number * 100} Example Street\nSampletown, MD 00000`,
      timeZone: TIME_ZONE,
      active: true,
      createdAt: ADDED,
    })
    for (let room = 1; room <= 8; room++) {
      store.rooms.push({
        id: roomId(number, room),
        facilityId: id,
        name: `Room ${room}`,
        beds: room === 2 ? 2 : 1,
        active: room !== 8,
        createdAt: ADDED,
      })
    }
    for (const night of [false, true]) {
      store.shifts.push({
        id: shiftId(number, night),
        facilityId: id,
        name: night ? 'Night' : 'Day',
        startsAt: night ? '19:00' : '07:00',
        endsAt: night ? '07:00' : '19:00',
        endsNextDay: night,
        peopleNeeded: 2,
        active: true,
        createdAt: ADDED,
      })
    }
  }

  store.documentTypes.push(...DOCUMENT_TYPES.map(([name, accessClass, usedFor]) => ({
    id: documentTypeId(name),
    name,
    accessClass,
    usedFor,
  })))
}

export function roomId(house: number, room: number): string {
  return idOf('room', house, room)
}

export function shiftId(house: number, night: boolean): string {
  return idOf('shift', house, night ? 'night' : 'day')
}

export function documentTypeId(name: string): string {
  return idOf('document type', name)
}

type TypeRow = [string, DocumentType['accessClass'], DocumentType['usedFor']]

const DOCUMENT_TYPES: TypeRow[] = [
  ['Application', 'staff_file', 'staff'],
  ['Interview', 'staff_file', 'staff'],
  ['Reference check', 'staff_file', 'staff'],
  ['Background check', 'staff_file', 'staff'],
  ['Signed job description', 'staff_file', 'staff'],
  ['Emergency contact', 'staff_file', 'staff'],
  ['Certificate', 'staff_file', 'staff'],
  ['Training certificate', 'staff_file', 'staff'],
  ['Competency form', 'staff_file', 'staff'],
  ['Orientation checklist', 'staff_file', 'staff'],
  ['Performance review', 'staff_file', 'staff'],
  ['TB screening', 'staff_health', 'staff'],
  ['Physical exam', 'staff_health', 'staff'],
  ['Vaccine record', 'staff_health', 'staff'],
  ['Warning or probation letter', 'staff_private', 'staff'],
  ['Resident agreement', 'resident', 'resident'],
  ['Consent form', 'resident', 'resident'],
  ['Authority paper', 'resident', 'resident'],
  ['Signed assessment', 'resident_health', 'resident'],
  ['Service plan', 'resident_health', 'resident'],
  ['MOLST form', 'resident_health', 'resident'],
  ['Hospital summary', 'resident_health', 'resident'],
  ['Incident report', 'resident_health', 'incident'],
  ['Staff statement', 'resident_health', 'incident'],
  ['Investigation report', 'resident_health', 'incident'],
  ['Written result', 'resident', 'complaint'],
  ['Complaint form', 'resident', 'complaint'],
  ['Quality meeting minutes', 'resident_health', 'facility'],
  ['Pharmacy report', 'resident_health', 'facility'],
  ['Inspection report', 'standard', 'facility'],
  ['License or permit', 'standard', 'facility'],
  ['Emergency plan', 'standard', 'facility'],
  ['Check log', 'standard', 'facility'],
  ['Payroll report', 'staff_file', 'facility'],
  ['Signed drill page', 'staff_file', 'drill'],
  ['Printed certificate', 'staff_file', 'training'],
  ['Sign-in page', 'staff_file', 'training'],
  ['Notice to the state', 'standard', 'closure'],
  ['Answer from the state', 'standard', 'closure'],
]
