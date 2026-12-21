import type { Drill, DrillKind, DrillSummary } from '@/api/planned'
import { lastDayOf, type Day } from '@/lib/days'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { entriesUntil, periodsBetween, type Entry } from '@/sample/obligations'
import { readDocument, storeDocument } from '@/sample/routes/documents'
import { created, type Routes } from '@/sample/server'
import type { DrillRow, Store } from '@/sample/store'
import {
  byId,
  documentsOf,
  documentView,
  entrySummary,
  named,
  staffName,
  today,
} from '@/sample/views'

const endOfYear = (day: Day): Day => lastDayOf(`${day.slice(0, 4)}-12`)

const KINDS: DrillKind[] = ['fire', 'disaster', 'orientation']

/** The kind of drill an item asks for. The sample tells by its name. */
export function kindOf({ requirement }: Entry): DrillKind {
  if (/fire/i.test(requirement.name)) return 'fire'

  return /orientation/i.test(requirement.name) ? 'orientation' : 'disaster'
}

/** The drills held on the shift of an entry, in its period. A day drill never covers a night. */
export function drillsOf(store: Store, entry: Entry): DrillRow[] {
  const { requirement, shiftId, dueOn } = entry
  if (requirement.area !== 'drill' || requirement.rule.type !== 'every' || !shiftId) return []
  const [{ from }] = periodsBetween(requirement.rule.period, dueOn, dueOn)

  return store.drills.filter(
    (drill) =>
      !drill.voided &&
      drill.shiftId === shiftId &&
      drill.kind === kindOf(entry) &&
      drill.heldOn >= from &&
      drill.heldOn <= dueOn,
  )
}

export function drillSummary(store: Store, row: DrillRow): DrillSummary {
  const { facilityId } = byId(store.shifts, row.shiftId)

  return {
    id: row.id,
    facility: named(store.facilities, facilityId),
    shift: named(store.shifts, row.shiftId),
    heldOn: row.heldOn,
    kind: row.kind,
    discussionOnly: row.discussionOnly,
  }
}

export function drillRoutes(store: Store): Routes {
  const kept = () => store.drills.filter(({ voided }) => !voided)
  const inHouse = (facilityId: string | null) => (row: { shiftId: string }) =>
    facilityId === null || byId(store.shifts, row.shiftId).facilityId === facilityId

  function view(row: DrillRow, isAdministrator: boolean): Drill {
    const entry = entriesUntil(store, endOfYear(row.heldOn), today()).find((item) =>
      drillsOf(store, item).includes(row),
    )

    return {
      ...drillSummary(store, row),
      discussionReason: row.discussionReason,
      participants: row.participantIds.map((id) => staffName(store, id)),
      residentCount: row.residentCount,
      scenario: row.scenario,
      steps: row.steps,
      workedWell: row.workedWell,
      didNotWork: row.didNotWork,
      improvements: row.improvements,
      documents: documentsOf(store, `drill:${row.id}`, isAdministrator),
      entry: entry ? entrySummary(store, entry) : null,
    }
  }

  function values(body: Record<string, unknown>) {
    const fields = new Fields(body)
    const shift = store.shifts.find(({ id }) => id === body.facilityShiftId)
    if (!shift) fields.reject('facilityShiftId', 'Choose a shift.')
    const heldOn = fields.day('heldOn')
    if (heldOn > today()) {
      fields.reject('heldOn', 'A drill is recorded once it has taken place.')
    }
    const discussionOnly = fields.flag('discussionOnly')
    const discussionReason = discussionOnly ? fields.text('discussionReason', 500) : null
    const participantIds = fields.list('participantIds')
    if (participantIds.length === 0) fields.reject('participantIds', 'Choose who took part.')
    for (const id of participantIds) byId(store.staff, id)
    const read = {
      shiftId: shift?.id ?? '',
      heldOn,
      kind: fields.oneOf('kind', KINDS, 'Choose what kind of drill.'),
      discussionOnly,
      discussionReason,
      participantIds,
      residentCount: fields.number('residentCount', 0, 99),
      scenario: fields.text('scenario', 2000),
      steps: fields.text('steps', 2000),
      workedWell: fields.text('workedWell', 2000),
      didNotWork: fields.text('didNotWork', 2000),
      improvements: fields.text('improvements', 2000),
    }
    fields.check()

    return read
  }

  return {
    'GET /api/drills': ({ query }) =>
      kept()
        .filter(inHouse(query.get('facilityId')))
        .sort((a, b) => b.heldOn.localeCompare(a.heldOn))
        .map((row) => drillSummary(store, row)),
    'GET /api/drills/owed': ({ query }) => {
      const facilityId = query.get('facilityId')

      // Every period that is open today ends by December.
      return entriesUntil(store, endOfYear(today()), today())
        .filter(
          (entry) =>
            entry.requirement.area === 'drill' &&
            entry.requirement.rule.type === 'every' &&
            entry.shiftId !== null &&
            entry.doneOn === null &&
            (facilityId === null || entry.facilityIds.includes(facilityId)) &&
            periodsBetween(entry.requirement.rule.period, entry.dueOn, entry.dueOn)[0].from <=
              today() &&
            drillsOf(store, entry).length === 0,
        )
        .sort((a, b) => a.dueOn.localeCompare(b.dueOn))
        .map((entry) => entrySummary(store, entry))
    },
    'POST /api/drills': ({ body, isAdministrator }) => {
      const row: DrillRow = { id: newId(), ...values(body), voided: false }
      store.drills.push(row)

      return created(view(row, isAdministrator))
    },
    'GET /api/drills/:id': ({ params, isAdministrator }) =>
      view(byId(kept(), params.id), isAdministrator),
    'PATCH /api/drills/:id': ({ params, body, isAdministrator }) => {
      const row = byId(kept(), params.id)
      if (body.voided === true) {
        const answer = view(row, isAdministrator)
        row.voided = true

        return answer
      }
      Object.assign(row, values(body))

      return view(row, isAdministrator)
    },
    'POST /api/drills/:id/documents': ({ params, body, account }) => {
      const { id } = byId(kept(), params.id)

      return created(
        documentView(
          store,
          storeDocument(store, `drill:${id}`, readDocument(store, body), account),
        ),
      )
    },
  }
}
