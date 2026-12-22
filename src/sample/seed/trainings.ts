import type { TrainingDelivery } from '@/api/planned'
import { addDays, type Day } from '@/lib/days'
import { idOf } from '@/sample/ids'
import { ADMIN } from '@/sample/seed/accounts'
import { addSampleDocument } from '@/sample/seed/documents'
import { documentTypeId } from '@/sample/seed/houses'
import { staffId } from '@/sample/seed/staff'
import type { Store } from '@/sample/store'

/** Name, held so many days ago, hours, content, how, and the numbers of the people. */
const TRAININGS: [string, number, number, string, TrainingDelivery, number[]][] = [
  [
    'Cognitive Impairment and Mental Health, Annual Refresher',
    12,
    2,
    'Calming approaches, changes in behavior, when to call the nurse',
    'online',
    [4, 6, 8, 11],
  ],
  [
    'Infection Control and Prevention, Annual',
    48,
    1,
    'Hand washing, gloves and masks, cleaning shared surfaces',
    'in_person',
    [3, 5, 7, 9, 12, 13],
  ],
  [
    'Fire and Life Safety',
    97,
    1.5,
    'Alarms, extinguishers, moving residents to the meeting point',
    'hands_on',
    [3, 4, 5, 6, 7, 8, 9],
  ],
  [
    'Cognitive Impairment and Mental Health Training, 6 hours',
    152,
    6,
    'The six required topics, with the end-of-course check',
    'online',
    [12, 13],
  ],
  [
    'Elopement Prevention and Response',
    188,
    1,
    'Door alarms, the search plan, who to call first',
    'in_person',
    [1, 3, 4, 5, 6],
  ],
]

export function seedTrainings(store: Store, today: Day): void {
  for (const [name, daysAgo, hours, content, delivery, people] of TRAININGS) {
    const id = idOf('training', name)
    const heldOn = addDays(today, -daysAgo)
    store.trainings.push({
      id,
      name,
      heldOn,
      hours,
      content,
      delivery,
      participantIds: people.map(staffId),
      voided: false,
    })
    addSampleDocument(store, `training:${id}`, 'Printed certificate', heldOn)
  }
}

/** Whose file, reviewed so many days ago, and what was missing: who brings it, by when, came. */
const REVIEWS: [
  person: number,
  daysAgo: number,
  missing: [type: string, owner: number, due: number, closed: number | null][],
][] = [
  [14, 2, [['Reference check', 1, 5, null], ['Signed job description', 14, 3, null]]],
  [10, 15, [['Background check', 10, -10, -11], ['Orientation checklist', 1, 6, null]]],
  [9, 31, [['Performance review', 1, -4, null]]],
  [4, 45, []],
]

export function seedFileReviews(store: Store, today: Day): void {
  const types = store.documentTypes.filter(
    ({ usedFor, accessClass }) => usedFor === 'staff' && accessClass === 'staff_file',
  )
  for (const [person, daysAgo, missing] of REVIEWS) {
    store.fileReviews.push({
      id: idOf('file review', person, daysAgo),
      staffMemberId: staffId(person),
      reviewedOn: addDays(today, -daysAgo),
      reviewedById: ADMIN,
      lines: types.map(({ id }) => {
        const line = missing.find(([type]) => documentTypeId(type) === id)

        return {
          typeId: id,
          onFile: !line,
          followUp: line
            ? {
                ownerId: staffId(line[1]),
                dueOn: addDays(today, line[2]),
                closedOn: line[3] === null ? null : addDays(today, line[3]),
              }
            : null,
        }
      }),
      voided: false,
    })
  }
}
