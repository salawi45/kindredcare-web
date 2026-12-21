import type { AssessmentKind } from '@/api/planned'
import { addDays, type Day } from '@/lib/days'
import { idOf, pick } from '@/sample/ids'
import { addSampleDocument } from '@/sample/seed/documents'
import { requirementId } from '@/sample/seed/requirements'
import { stayId } from '@/sample/seed/residents'
import { staffId } from '@/sample/seed/staff'
import type { Store } from '@/sample/store'

const HOSPITAL = 'Sample General Hospital'

/** Resident, left and back so many days ago. The first one is still there. */
const HOSPITAL_STAYS: [resident: number, left: number, back: number | null][] = [
  [9, 2, null],
  [6, 9, 1],
  [13, 40, 36],
  [1, 96, 93],
]

/** Before the items: each return opens an entry. */
export function seedHospitalStays(store: Store, today: Day): void {
  for (const [resident, left, back] of HOSPITAL_STAYS) {
    store.hospitalStays.push({
      id: idOf('hospital stay', resident, left),
      stayId: stayId(resident),
      leftOn: addDays(today, -left),
      destination: HOSPITAL,
      returnedOn: back === null ? null : addDays(today, -back),
      voided: false,
    })
  }
}

/** After the items: the last visits that were marked done are the assessments on record. */
export function seedAssessments(store: Store): void {
  for (const { residentId, admittedOn } of store.stays) {
    const doneOn = addDays(admittedOn, -6)
    const id = add(store, residentId, 'full', doneOn)
    addSampleDocument(store, `assessment:${id}`, 'Signed assessment', doneOn)
    addLast(store, residentId, '45-day nurse visit', 'nurse_visit', 2)
    addLast(store, residentId, 'Assessment after a hospital stay', 'after_hospital', 1)
  }
}

function addLast(
  store: Store,
  residentId: string,
  item: string,
  kind: AssessmentKind,
  number: number,
): void {
  store.completions
    .filter(({ entry }) => entry.startsWith(`${requirementId(item)}|${residentId}|`))
    .sort((a, b) => a.doneOn.localeCompare(b.doneOn))
    .slice(-number)
    .forEach(({ entry, doneOn }) => {
      const id = add(store, residentId, kind, doneOn)
      // Its signed form is on the assessment.
      for (const row of store.documents) {
        if (row.owner === `entry:${entry}`) row.owner = `assessment:${id}`
      }
    })
}

function add(store: Store, residentId: string, kind: AssessmentKind, doneOn: Day): string {
  const id = idOf('assessment', residentId, kind, doneOn)
  const level = ([1, 2, 2, 3] as const)[pick(4, residentId)]
  store.assessments.push({
    id,
    residentId,
    kind,
    doneOn,
    // The delegating nurse.
    doneById: staffId(2),
    levelOfCare: level,
    awakeAtNight: level === 3,
    medication: (['alone', 'with_help', 'given_by_staff'] as const)[level - 1],
    decisionCapacity: (['own_decisions', 'some_decisions', 'someone_else'] as const)[level - 1],
    voided: false,
  })

  return id
}
