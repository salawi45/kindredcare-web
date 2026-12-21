import type { InspectionVerdict } from '@/api/planned'
import { addDays, type Day } from '@/lib/days'
import { idOf } from '@/sample/ids'
import { entriesUntil } from '@/sample/obligations'
import { ADMIN } from '@/sample/seed/accounts'
import { addSampleDocument } from '@/sample/seed/documents'
import { HOUSE_1, HOUSE_2 } from '@/sample/seed/houses'
import { requirementId } from '@/sample/seed/requirements'
import type { Store } from '@/sample/store'

type Line = [
  house: 1 | 2,
  daysAgo: number,
  subject: string,
  inspector: string,
  verdict: InspectionVerdict | null,
  file: string | null,
]

const FIRE_COMPANY = 'Example Fire Protection Company'

const LINES: Line[] = [
  [2, 3, 'Fire extinguishers', FIRE_COMPANY, 'passed', 'Inspection report'],
  // The report has not come yet.
  [1, 6, 'Kitchen and food safety', 'County health office', null, null],
  [1, 38, 'Pharmacy review', 'Sample Pharmacy', 'points_to_fix', 'Pharmacy report'],
  [2, 41, 'Pharmacy review', 'Sample Pharmacy', 'passed', 'Pharmacy report'],
  [1, 74, 'Yearly state survey', 'State licensing office', 'points_to_fix', 'Inspection report'],
  [2, 96, 'Heating and hot water', 'Sample Heating Company', 'passed', 'Inspection report'],
]

/** Visits that ended with a verdict, planned or not. */
export function seedInspections(store: Store, today: Day): void {
  for (const [house, daysAgo, subject, inspector, verdict, file] of LINES) {
    const day = addDays(today, -daysAgo)
    addInspection(store, house === 1 ? HOUSE_1 : HOUSE_2, day, subject, inspector, verdict, file)
  }

  // The yearly fire inspection of each house is the proof of its entry.
  const yearly = entriesUntil(store, today, today).filter(
    ({ requirement, doneOn }) =>
      requirement.id === requirementId('Fire inspection') && doneOn !== null,
  )
  for (const { key, doneOn, facilityIds } of yearly) {
    const [house] = facilityIds
    const verdict = house === HOUSE_1 ? 'passed' : 'points_to_fix'
    const id = addInspection(
      store,
      house,
      doneOn!,
      'Yearly fire inspection',
      FIRE_COMPANY,
      verdict,
      'Inspection report',
    )
    store.proofs.set(key, id)
    // The report is on the inspection, so it is uploaded once.
    store.documents = store.documents.filter(({ owner }) => owner !== `entry:${key}`)
  }

  store.entryNotes.push(
    ...yearly.slice(0, 1).map(({ key }) => ({
      id: idOf('entry note', key),
      entry: key,
      body: 'The report has the old name of the company. It is the same company.',
      writtenAt: `${addDays(today, -60)}T16:10:00Z`,
      writtenById: ADMIN,
      voided: false,
    })),
  )
}

function addInspection(
  store: Store,
  facilityId: string,
  inspectedOn: Day,
  subject: string,
  inspector: string,
  verdict: InspectionVerdict | null,
  file: string | null,
): string {
  const id = idOf('inspection', facilityId, subject, inspectedOn)
  store.inspections.push({ id, facilityId, inspectedOn, subject, inspector, verdict, voided: false })
  if (file) addSampleDocument(store, `inspection:${id}`, file, inspectedOn)

  return id
}
