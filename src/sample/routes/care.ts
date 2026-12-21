import type {
  Assessment,
  AssessmentKind,
  AssessmentSummary,
  HospitalStay,
} from '@/api/planned'
import { addDays, addMonths } from '@/lib/days'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { entriesUntil, type Entry } from '@/sample/obligations'
import { readDocument, storeDocument } from '@/sample/routes/documents'
import { created, invalid, type Routes } from '@/sample/server'
import type { AssessmentRow, HospitalStayRow, Store } from '@/sample/store'
import {
  byId,
  documentsOf,
  documentView,
  entrySummary,
  residentName,
  staffName,
  today,
} from '@/sample/views'

const FAR = '9999-12-31'

const KINDS: AssessmentKind[] = [
  'full',
  'six_month_review',
  'nurse_visit',
  'medication_review',
  'after_hospital',
]

/** The assessments an entry asks for: the ones done between what started it and its end. */
export function assessmentsOf(store: Store, entry: Entry): AssessmentRow[] {
  const { rule } = entry.requirement
  const isVisit = rule.type === 'after_last' && /nurse visit/i.test(entry.requirement.name)
  if (!isVisit && rule.type !== 'after_return') return []
  const opened = addDays(entry.dueOn, -rule.days)

  return store.assessments.filter(
    (row) =>
      !row.voided &&
      row.residentId === entry.residentId &&
      row.kind === (isVisit ? 'nurse_visit' : 'after_hospital') &&
      // The visit of the day a period opens belongs to the one before.
      (isVisit ? row.doneOn > opened : row.doneOn >= opened) &&
      row.doneOn <= (entry.doneOn ?? today()),
  )
}

/** Hospital stays and assessments of a resident. */
export function careRoutes(store: Store): Routes {
  const staysOf = (residentId: string) =>
    store.stays.filter((stay) => stay.residentId === residentId).map(({ id }) => id)

  function hospitalStaysOf(residentId: string): HospitalStayRow[] {
    byId(store.residents, residentId)
    const stays = staysOf(residentId)

    return store.hospitalStays
      .filter(({ stayId, voided }) => stays.includes(stayId) && !voided)
      .sort((a, b) => b.leftOn.localeCompare(a.leftOn))
  }

  function hospitalView(residentId: string): HospitalStay[] {
    const entries = entriesUntil(store, addMonths(today(), 6), today()).filter(
      (entry) =>
        entry.residentId === residentId && entry.requirement.rule.type === 'after_return',
    )

    return hospitalStaysOf(residentId).map(({ id, leftOn, destination, returnedOn }) => {
      const entry = entries.find(({ key }) => key.endsWith(`|${id}`))

      return {
        id,
        leftOn,
        destination,
        returnedOn,
        entry: entry ? entrySummary(store, entry) : null,
      }
    })
  }

  function hospitalValues(residentId: string, body: Record<string, unknown>, own?: string) {
    const fields = new Fields(body)
    const leftOn = fields.day('leftOn')
    const destination = fields.text('destination')
    const returnedOn = fields.optionalDay('returnedOn')
    if (leftOn > today()) fields.reject('leftOn', 'The date cannot be after today.')
    if (returnedOn && returnedOn > today()) {
      fields.reject('returnedOn', 'The date cannot be after today.')
    }
    if (returnedOn && returnedOn < leftOn) {
      fields.reject('returnedOn', 'They cannot be back before they left.')
    }
    const other = hospitalStaysOf(residentId).find(
      (row) =>
        row.id !== own &&
        row.leftOn < (returnedOn ?? FAR) &&
        leftOn < (row.returnedOn ?? FAR),
    )
    if (other) fields.reject('leftOn', 'They were already at the hospital on some of these days.')
    fields.check()

    return { leftOn, destination, returnedOn }
  }

  const ofResident = (residentId: string) =>
    store.assessments.filter((row) => row.residentId === residentId && !row.voided)

  function summary(row: AssessmentRow): AssessmentSummary {
    return {
      id: row.id,
      kind: row.kind,
      doneOn: row.doneOn,
      doneBy: staffName(store, row.doneById),
      levelOfCare: row.levelOfCare,
      awakeAtNight: row.awakeAtNight,
      medication: row.medication,
      decisionCapacity: row.decisionCapacity,
    }
  }

  function view(row: AssessmentRow, isAdministrator: boolean): Assessment {
    return {
      ...summary(row),
      resident: residentName(store, row.residentId),
      documents: documentsOf(store, `assessment:${row.id}`, isAdministrator),
    }
  }

  function values(body: Record<string, unknown>) {
    const fields = new Fields(body)
    const doneOn = fields.day('doneOn')
    if (doneOn > today()) fields.reject('doneOn', 'The date cannot be after today.')
    const person = store.staff.find(({ id }) => id === body.doneById)
    if (!person) fields.reject('doneById', 'Choose who did it.')
    const level = fields.number('levelOfCare', 1, 3) as 1 | 2 | 3
    if (typeof body.awakeAtNight !== 'boolean') fields.reject('awakeAtNight', 'Choose yes or no.')
    const read = {
      kind: fields.oneOf('kind', KINDS, 'Choose what kind of assessment.'),
      doneOn,
      doneById: person?.id ?? '',
      levelOfCare: level,
      awakeAtNight: fields.flag('awakeAtNight'),
      medication: fields.oneOf(
        'medication',
        ['alone', 'with_help', 'given_by_staff'],
        'Choose how medication is taken.',
      ),
      decisionCapacity: fields.oneOf(
        'decisionCapacity',
        ['own_decisions', 'some_decisions', 'someone_else'],
        'Choose who decides.',
      ),
    }
    fields.check()

    return read
  }

  return {
    'GET /api/residents/:id/hospital-stays': ({ params }) => hospitalView(params.id),
    'POST /api/residents/:id/hospital-stays': ({ params, body }) => {
      const stay = store.stays.find(
        ({ residentId, endedOn }) => residentId === params.id && endedOn === null,
      )
      if (!stay) throw invalid(['leftOn', "They don't live here now."])
      const read = hospitalValues(params.id, body)
      store.hospitalStays.push({ id: newId(), stayId: stay.id, ...read, voided: false })

      return created(hospitalView(params.id))
    },
    'PATCH /api/residents/:id/hospital-stays/:hospitalStayId': ({ params, body }) => {
      const row = byId(hospitalStaysOf(params.id), params.hospitalStayId)
      if (body.voided === true) row.voided = true
      else Object.assign(row, hospitalValues(params.id, body, row.id))

      return hospitalView(params.id)
    },

    'GET /api/residents/:id/assessments': ({ params }) => {
      byId(store.residents, params.id)

      return ofResident(params.id)
        .sort((a, b) => b.doneOn.localeCompare(a.doneOn))
        .map(summary)
    },
    'POST /api/residents/:id/assessments': ({ params, body, isAdministrator }) => {
      const { id: residentId } = byId(store.residents, params.id)
      const row: AssessmentRow = { id: newId(), residentId, ...values(body), voided: false }
      store.assessments.push(row)

      return created(view(row, isAdministrator))
    },
    'GET /api/residents/:id/assessments/:assessmentId': ({ params, isAdministrator }) =>
      view(byId(ofResident(params.id), params.assessmentId), isAdministrator),
    'PATCH /api/residents/:id/assessments/:assessmentId': ({ params, body, isAdministrator }) => {
      const row = byId(ofResident(params.id), params.assessmentId)
      if (body.voided === true) row.voided = true
      else Object.assign(row, values(body))

      return view(row, isAdministrator)
    },
    'POST /api/residents/:id/assessments/:assessmentId/documents': ({ params, body, account }) => {
      const { id } = byId(ofResident(params.id), params.assessmentId)
      const file = readDocument(store, body)

      return created(
        documentView(store, storeDocument(store, `assessment:${id}`, file, account)),
      )
    },
  }
}
