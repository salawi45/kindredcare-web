import type { ComplaintSource, IncidentKind, IncidentRecipient } from '@/api/planned'
import { addDays, dayAt, type Day } from '@/lib/days'
import { idOf, pick } from '@/sample/ids'
import { housesOf } from '@/sample/obligations'
import { addSampleDocument } from '@/sample/seed/documents'
import { HOUSE_1, HOUSE_2, shiftId, TIME_ZONE } from '@/sample/seed/houses'
import { requirementId } from '@/sample/seed/requirements'
import type { DrillRow, Store } from '@/sample/store'

type Story = Pick<
  DrillRow,
  'scenario' | 'steps' | 'workedWell' | 'didNotWork' | 'improvements'
>

const FIRE: Story[] = [
  {
    scenario: 'A small fire in the laundry room.',
    steps: 'The alarm was called out. Everyone went to the front lawn, and was counted there.',
    workedWell: 'Every door was closed on the way out.',
    didNotWork: 'The side gate was slow to open.',
    improvements: 'Keep the key of the side gate on the hook by the door.',
  },
  {
    scenario: 'Smoke in the kitchen while dinner is prepared.',
    steps: 'The stove was turned off. Everyone left by the back door and met at the parking area.',
    workedWell: 'The count was finished in a few minutes.',
    didNotWork: 'One flashlight had no batteries.',
    improvements: 'Check the flashlights on the first day of each month.',
  },
]

const DISASTER: Story[] = [
  {
    scenario: 'A storm, with no power for six hours.',
    steps: 'Everyone gathered in the living room. Lights, water and blankets were brought there.',
    workedWell: 'The emergency box was complete.',
    didNotWork: 'The radio took time to find.',
    improvements: 'Keep the radio in the emergency box.',
  },
  {
    scenario: 'A water leak that closes the first floor.',
    steps: 'The water was shut off. The other house was called, and the transport was planned.',
    workedWell: 'Everyone knew who to call.',
    didNotWork: 'The shut-off valve had no label.',
    improvements: 'Label the valve, and show it to new staff.',
  },
]

/** The drills behind the entries that were marked done. */
export function seedDrills(store: Store, today: Day): void {
  for (const [item, kind, stories] of [
    ['Fire drill', 'fire', FIRE],
    ['Disaster drill', 'disaster', DISASTER],
  ] as const) {
    const done = store.completions.filter(({ entry }) => entry.startsWith(requirementId(item)))
    for (const { entry, doneOn } of done) {
      const id = addDrill(store, entry.split('|')[1], doneOn, kind, stories[pick(2, entry)])
      for (const row of store.documents) if (row.owner === `entry:${entry}`) row.owner = `drill:${id}`
    }
  }

  // One was only talked through.
  const talked = store.drills.filter(({ kind }) => kind === 'disaster').at(-1)
  if (talked) {
    talked.discussionOnly = true
    talked.discussionReason = 'Moving residents outside in that weather could have harmed them.'
  }
  addDrill(store, shiftId(1, false), addDays(today, -18), 'orientation', FIRE[0])
}

function addDrill(
  store: Store,
  shift: string,
  heldOn: Day,
  kind: DrillRow['kind'],
  story: Story,
): string {
  const id = idOf('drill', shift, heldOn, kind)
  const { facilityId } = store.shifts.find((row) => row.id === shift)!
  const staff = store.staff.filter(
    ({ id: person, hireDate, separationDate }) =>
      hireDate <= heldOn &&
      (separationDate === null || separationDate >= heldOn) &&
      housesOf(store, person, heldOn).join() === facilityId,
  )
  const first = pick(Math.max(1, staff.length), id)
  store.drills.push({
    id,
    shiftId: shift,
    heldOn,
    kind,
    discussionOnly: false,
    discussionReason: null,
    participantIds: [0, 1, 2].slice(0, staff.length).map((step) => staff[(first + step) % staff.length].id),
    residentCount: store.stays.filter(
      (stay) =>
        stay.facilityId === facilityId &&
        stay.admittedOn <= heldOn &&
        (stay.endedOn === null || stay.endedOn > heldOn),
    ).length,
    ...story,
    voided: false,
  })

  return id
}

const HOUR = 3_600_000

/** House, kind, learned so many hours ago, report uploaded so many hours later, who was told. */
const INCIDENTS: [
  house: 1 | 2,
  kind: IncidentKind,
  hoursAgo: number,
  report: number | null,
  told: IncidentRecipient[],
][] = [
  // The report is still to come.
  [2, 'injury_or_fall', 19, null, ['family', 'delegating_nurse']],
  [1, 'missing', 24 * 12 + 5, 4, ['manager', 'family', 'state']],
  [1, 'treatment_error', 24 * 33 + 2, 9, ['delegating_nurse', 'doctor']],
  [2, 'emergency', 24 * 71 + 7, 6, ['manager', 'state']],
]

export function seedIncidents(store: Store): void {
  for (const [house, kind, hoursAgo, report, told] of INCIDENTS) {
    const id = idOf('incident', house, kind, hoursAgo)
    const known = Math.floor(Date.now() / HOUR - hoursAgo) * HOUR + 20 * 60_000
    const at = (hours: number) => new Date(known + hours * HOUR).toISOString()
    store.incidents.push({
      id,
      facilityId: house === 1 ? HOUSE_1 : HOUSE_2,
      kind,
      happenedAt: at(-1),
      knownAt: at(0),
      told: told.map((recipient, index) => ({
        id: idOf('notice', id, recipient),
        recipient,
        toldAt: at(0.5 + index / 2),
      })),
      voided: false,
    })
    if (report === null) continue
    const day = dayAt(new Date(known), TIME_ZONE)
    addSampleDocument(store, `incident:${id}`, 'Incident report', day).uploadedAt = at(report)
  }
}

/** House, from whom, received so many days ago, and each step so many days after that. */
const COMPLAINTS: [
  house: 1 | 2,
  from: ComplaintSource,
  daysAgo: number,
  answer: number | null,
  investigation: number | null,
  result: number | null,
][] = [
  [1, 'family', 3, 1, null, null],
  // The investigation is late.
  [2, 'resident', 9, 1, null, null],
  [1, 'staff', 48, 2, 4, 5],
  [2, 'family', 93, 1, 5, 6],
]

export function seedComplaints(store: Store, today: Day): void {
  for (const [house, receivedFrom, daysAgo, ...steps] of COMPLAINTS) {
    const id = idOf('complaint', house, daysAgo)
    const receivedOn = addDays(today, -daysAgo)
    const [answer, investigation, result] = steps.map((days) =>
      days === null ? undefined : addDays(receivedOn, days),
    )
    store.complaints.push({
      id,
      facilityId: house === 1 ? HOUSE_1 : HOUSE_2,
      receivedFrom,
      receivedOn,
      done: { answer, investigation, written_result: result },
      voided: false,
    })
    if (result) addSampleDocument(store, `complaint:${id}`, 'Written result', result)
  }
}
