import type {
  Complaint,
  ComplaintStepName,
  ComplaintSummary,
  Incident,
  IncidentKind,
  IncidentRecipient,
  IncidentSummary,
} from '@/api/planned'
import { addDays, weekdayNumber, type Day } from '@/lib/days'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { readDocument, storeDocument } from '@/sample/routes/documents'
import { created, found, type Routes } from '@/sample/server'
import type { ComplaintRow, IncidentRow, Store } from '@/sample/store'
import { byId, documentsOf, documentView, named, today } from '@/sample/views'

const KINDS: IncidentKind[] = [
  'death',
  'missing',
  'assault',
  'injury_or_fall',
  'abuse_or_neglect',
  'treatment_error',
  'emergency',
  'serious_harm',
]

const RECIPIENTS: IncidentRecipient[] = [
  'family',
  'doctor',
  'delegating_nurse',
  'manager',
  'state',
  'police',
  'ombudsman',
  'adult_protection',
]

const REPORT_HOURS = 24

/**
 * Working days for each step of a complaint: the shortest time the house's own papers give
 * (D-065). They give none for the written result, so it goes with the investigation.
 */
const STEPS: [ComplaintStepName, number][] = [
  ['answer', 2],
  ['investigation', 5],
  ['written_result', 5],
]

function afterWorkingDays(day: Day, days: number): Day {
  let result = day
  for (let left = days; left > 0; ) {
    result = addDays(result, 1)
    if (weekdayNumber(result) !== 0 && weekdayNumber(result) !== 6) left -= 1
  }

  return result
}

/** A moment, as the form sends it. Never in the future. */
function moment(fields: Fields, name: string, body: Record<string, unknown>): string {
  const time = typeof body[name] === 'string' ? Date.parse(body[name]) : Number.NaN
  if (Number.isNaN(time)) {
    fields.reject(name, 'Enter a day and a time.')
    return ''
  }
  if (time > Date.now()) fields.reject(name, 'This cannot be later than now.')

  return new Date(time).toISOString()
}

export function incidentRoutes(store: Store): Routes {
  const incidents = () => store.incidents.filter(({ voided }) => !voided)
  const complaints = () => store.complaints.filter(({ voided }) => !voided)
  const ofHouse = (facilityId: string | null) => (row: { facilityId: string }) =>
    facilityId === null || row.facilityId === facilityId

  function incidentSummary(row: IncidentRow): IncidentSummary {
    const uploaded = store.documents
      .filter(({ owner, voided }) => owner === `incident:${row.id}` && !voided)
      .map(({ uploadedAt }) => uploadedAt)
      .sort()

    return {
      id: row.id,
      facility: named(store.facilities, row.facilityId),
      kind: row.kind,
      happenedAt: row.happenedAt,
      knownAt: row.knownAt,
      reportDueAt: new Date(Date.parse(row.knownAt) + REPORT_HOURS * 3_600_000).toISOString(),
      reportedAt: uploaded[0] ?? null,
    }
  }

  function incidentView(row: IncidentRow, isAdministrator: boolean): Incident {
    return {
      ...incidentSummary(row),
      documents: documentsOf(store, `incident:${row.id}`, isAdministrator),
      told: [...row.told].sort((a, b) => a.toldAt.localeCompare(b.toldAt)),
    }
  }

  function facilityOf(fields: Fields, body: Record<string, unknown>): string {
    const facility = store.facilities.find(({ id }) => id === body.facilityId)
    if (!facility) fields.reject('facilityId', 'Choose a location.')

    return facility?.id ?? ''
  }

  function incidentValues(body: Record<string, unknown>) {
    const fields = new Fields(body)
    const read = {
      facilityId: facilityOf(fields, body),
      kind: fields.oneOf('kind', KINDS, 'Choose what kind of incident.'),
      happenedAt: moment(fields, 'happenedAt', body),
      knownAt: moment(fields, 'knownAt', body),
    }
    if (read.happenedAt && read.knownAt && read.knownAt < read.happenedAt) {
      fields.reject('knownAt', 'It cannot be learned before it happened.')
    }
    fields.check()

    return read
  }

  function complaintSummary(row: ComplaintRow): ComplaintSummary {
    return {
      id: row.id,
      facility: named(store.facilities, row.facilityId),
      receivedFrom: row.receivedFrom,
      receivedOn: row.receivedOn,
      steps: STEPS.map(([name, days]) => ({
        name,
        dueOn: afterWorkingDays(row.receivedOn, days),
        doneOn: row.done[name] ?? null,
      })),
    }
  }

  function complaintView(row: ComplaintRow, isAdministrator: boolean): Complaint {
    return {
      ...complaintSummary(row),
      documents: documentsOf(store, `complaint:${row.id}`, isAdministrator),
    }
  }

  function complaintValues(body: Record<string, unknown>) {
    const fields = new Fields(body)
    const read = {
      facilityId: facilityOf(fields, body),
      receivedFrom: fields.oneOf(
        'receivedFrom',
        ['resident', 'family', 'staff'],
        'Choose who complained.',
      ),
      receivedOn: fields.day('receivedOn'),
    }
    if (read.receivedOn > today()) fields.reject('receivedOn', 'The date cannot be after today.')
    fields.check()

    return read
  }

  return {
    'GET /api/incidents': ({ query }) =>
      incidents()
        .filter(ofHouse(query.get('facilityId')))
        .sort((a, b) => b.knownAt.localeCompare(a.knownAt))
        .map(incidentSummary),
    'POST /api/incidents': ({ body, isAdministrator }) => {
      const row: IncidentRow = { id: newId(), ...incidentValues(body), told: [], voided: false }
      store.incidents.push(row)

      return created(incidentView(row, isAdministrator))
    },
    'GET /api/incidents/:id': ({ params, isAdministrator }) =>
      incidentView(byId(incidents(), params.id), isAdministrator),
    'PATCH /api/incidents/:id': ({ params, body, isAdministrator }) => {
      const row = byId(incidents(), params.id)
      if (body.voided === true) row.voided = true
      else Object.assign(row, incidentValues(body))

      return incidentView(row, isAdministrator)
    },
    'POST /api/incidents/:id/documents': ({ params, body, account }) => {
      const { id } = byId(incidents(), params.id)
      const file = readDocument(store, body)

      return created(
        documentView(store, storeDocument(store, `incident:${id}`, file, account)),
      )
    },
    'POST /api/incidents/:id/notices': ({ params, body, isAdministrator }) => {
      const row = byId(incidents(), params.id)
      const fields = new Fields(body)
      const recipient = fields.oneOf('recipient', RECIPIENTS, 'Choose who was told.')
      const toldAt = moment(fields, 'toldAt', body)
      if (toldAt && toldAt < row.happenedAt) {
        fields.reject('toldAt', 'This cannot be before it happened.')
      }
      fields.check()
      row.told.push({ id: newId(), recipient, toldAt })

      return created(incidentView(row, isAdministrator))
    },
    'PATCH /api/incidents/:id/notices/:noticeId': ({ params, body, isAdministrator }) => {
      const row = byId(incidents(), params.id)
      const notice = byId(row.told, params.noticeId)
      if (body.voided === true) row.told = row.told.filter((item) => item !== notice)

      return incidentView(row, isAdministrator)
    },

    'GET /api/complaints': ({ query }) =>
      complaints()
        .filter(ofHouse(query.get('facilityId')))
        .sort((a, b) => b.receivedOn.localeCompare(a.receivedOn))
        .map(complaintSummary),
    'POST /api/complaints': ({ body, isAdministrator }) => {
      const row: ComplaintRow = { id: newId(), ...complaintValues(body), done: {}, voided: false }
      store.complaints.push(row)

      return created(complaintView(row, isAdministrator))
    },
    'GET /api/complaints/:id': ({ params, isAdministrator }) =>
      complaintView(byId(complaints(), params.id), isAdministrator),
    'PATCH /api/complaints/:id': ({ params, body, isAdministrator }) => {
      const row = byId(complaints(), params.id)
      if (body.voided === true) row.voided = true
      else Object.assign(row, complaintValues(body))

      return complaintView(row, isAdministrator)
    },
    'PATCH /api/complaints/:id/steps/:step': ({ params, body, isAdministrator }) => {
      const row = byId(complaints(), params.id)
      const [name] = byStep(params.step)
      const fields = new Fields(body)
      if (body.doneOn === null) {
        delete row.done[name]
      } else {
        const doneOn = fields.day('doneOn')
        if (doneOn > today()) fields.reject('doneOn', 'The date cannot be after today.')
        if (doneOn && doneOn < row.receivedOn) {
          fields.reject('doneOn', 'The date cannot be before the complaint.')
        }
        fields.check()
        row.done[name] = doneOn
      }

      return complaintView(row, isAdministrator)
    },
    'POST /api/complaints/:id/documents': ({ params, body, account }) => {
      const { id } = byId(complaints(), params.id)
      const file = readDocument(store, body)

      return created(
        documentView(store, storeDocument(store, `complaint:${id}`, file, account)),
      )
    },
  }
}

function byStep(name: string): [ComplaintStepName, number] {
  return found(STEPS.find(([step]) => step === name))
}
