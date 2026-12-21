import { ROUTES, type AppRoute } from '@/routes'
import { monthOf } from '@/lib/days'
import { entriesOfMonth } from '@/sample/obligations'
import { residentId, stayId } from '@/sample/seed/residents'
import { staffId } from '@/sample/seed/staff'
import type { Store } from '@/sample/store'
import { entryId, today } from '@/sample/views'

/** A resident with contacts, notes and files, and a caregiver with a warning. */
const RESIDENT = residentId(1)
const CAREGIVER = staffId(7)

type Find = (store: Store) => { id: string } | undefined

const ofCaregiver = <Row extends { staffMemberId: string }>(rows: Row[]) =>
  rows.find(({ staffMemberId }) => staffMemberId === CAREGIVER)

/** The record that opens for each part of an address that is an id. */
const RECORDS: Record<string, Find> = {
  '/residents/:id': () => ({ id: RESIDENT }),
  '/residents/:id/stays/:stayId': () => ({ id: stayId(1) }),
  '/residents/:id/contacts/:contactId': ({ contacts }) =>
    contacts.find((contact) => contact.residentId === RESIDENT),
  '/residents/:id/hospital-stays/:hospitalStayId': ({ hospitalStays }) =>
    hospitalStays.find((stay) => stay.stayId === stayId(1)),
  '/residents/:id/assessments/:assessmentId': ({ assessments }) =>
    assessments.find((assessment) => assessment.residentId === RESIDENT),
  '/schedule/:facilityId': ({ facilities }) => facilities[0],
  // Not a record: the day of the shift that opens.
  '/schedule/:facilityId/:day': () => ({ id: today() }),
  '/schedule/:facilityId/:day/:shiftId': ({ shifts }) => shifts[0],
  '/staff/:id': () => ({ id: CAREGIVER }),
  '/staff/positions/:entryId': ({ positions }) => positions[0],
  '/staff/certification-types/:entryId': ({ certificationTypes }) => certificationTypes[0],
  '/staff/:id/houses/:entryId': ({ houseAssignments }) => ofCaregiver(houseAssignments),
  '/staff/:id/positions/:entryId': ({ positionAssignments }) => ofCaregiver(positionAssignments),
  '/staff/:id/certifications/:entryId': ({ certifications }) => ofCaregiver(certifications),
  '/staff/:id/education/:entryId': ({ education }) => ofCaregiver(education),
  '/compliance/entries/:id': (store) => ({ id: openEntryId(store) }),
  '/compliance/items/:id': ({ requirements }) => requirements[0],
  '/compliance/inspections/:id': ({ inspections }) => inspections[0],
  '/records/drills/:id': ({ drills }) => drills[0],
  '/records/trainings/:id': ({ trainings }) => trainings[0],
  '/records/file-reviews/:id': ({ fileReviews }) => fileReviews[0],
  '/records/incidents/:id': ({ incidents }) => incidents[0],
  '/records/complaints/:id': ({ complaints }) => complaints[0],
  '/files/:id': ({ documents }) =>
    documents.find(({ owner }) => owner === `resident:${RESIDENT}`),
  // The one that was closed once.
  '/locations/:id': ({ facilities }) => facilities[1],
  '/locations/:id/licenses/:licenseId': ({ licenses, facilities }) =>
    licenses.find(({ facilityId }) => facilityId === facilities[1].id),
  '/locations/:id/status/:statusId': ({ houseStatuses }) => houseStatuses[0],
  '/locations/:id/rooms/:roomId': ({ rooms, facilities }) =>
    rooms.find(({ facilityId }) => facilityId === facilities[1].id),
  '/locations/:id/shifts/:shiftId': ({ shifts, facilities }) =>
    shifts.find(({ facilityId }) => facilityId === facilities[1].id),
  '/users/:id': ({ users }) => users[1],
}

/** An entry still open this month. */
function openEntryId(store: Store): string {
  const open = entriesOfMonth(store, monthOf(today()), today()).find(({ doneOn }) => !doneOn)

  return entryId(open!.key)
}

/** The address of a page, with an invented record in the place of each id. */
export function addressOf({ path }: AppRoute, store: Store): string {
  const parts = path.split('/')

  return parts
    .map((part, index) => {
      if (!part.startsWith(':')) return part
      const upToHere = parts.slice(0, index + 1).join('/')
      const record = RECORDS[upToHere]?.(store)
      if (!record) throw new Error(`Say which record opens at ${upToHere}.`)

      return record.id
    })
    .join('/')
}

export { ROUTES }
