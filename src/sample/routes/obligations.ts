import type {
  Completion,
  Dashboard,
  Obligation,
  ObligationState,
  Requirement,
} from '@/api/planned'
import { addDays, addMonths, isMonth, monthOf, type Day } from '@/lib/days'
import { byLastName } from '@/lib/people'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { entriesOfMonth, entriesUntil, isSameLine, type Entry } from '@/sample/obligations'
import { readDocument, storeDocument } from '@/sample/routes/documents'
import { assessmentsOf } from '@/sample/routes/care'
import { drillsOf, drillSummary } from '@/sample/routes/drills'
import { currentLicenses } from '@/sample/routes/licenses'
import { inspectionSummary } from '@/sample/routes/inspections'
import { created, forbidden, found, invalid, type Call, type Routes } from '@/sample/server'
import type { CompletionRow, RequirementRow, Store } from '@/sample/store'
import {
  authorOf,
  byId,
  documentsOf,
  documentView,
  entryId,
  entrySummary,
  isRestricted,
  named,
  staffName,
  today,
} from '@/sample/views'

/** How far ahead, and how far back, the page of one person looks. */
const DAYS_AHEAD = 60
const DAYS_BACK = 30
/** The furthest entry that can be opened. */
const YEARS_AHEAD = 3
/** How many of the late ones Home shows for each house. */
const FIRST_OVERDUE = 5
const EXPIRING_DAYS = 90

const byDueDate = (a: Entry, b: Entry) => a.dueOn.localeCompare(b.dueOn)

export function requirementView(store: Store, row: RequirementRow): Requirement {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    area: row.area,
    appliesTo: row.appliesTo,
    positions: row.positionIds.map((id) => named(store.positions, id)),
    facilities: row.facilityIds.map((id) => named(store.facilities, id)),
    rule: row.rule,
    documentTypes: row.documentTypeIds.map((id) => named(store.documentTypes, id)),
    sourceClass: row.sourceClass,
    citation: row.citation,
    validatedBy: row.validatedBy,
    validatedOn: row.validatedOn,
    active: row.active,
  }
}

export function obligationRoutes(store: Store): Routes {
  const allEntries = () => entriesUntil(store, addMonths(today(), 12 * YEARS_AHEAD), today())

  function entryOf(id: string): Entry {
    return found(allEntries().find(({ key }) => entryId(key) === id))
  }

  /** Employees' medical items: an agent sees the dates and nothing else (D-061). */
  const isMedical = ({ requirement }: Entry) => requirement.area === 'staff_health'

  function openTo({ isAdministrator, params }: Call): Entry {
    const entry = entryOf(params.id)
    if (isMedical(entry) && !isAdministrator) throw forbidden()

    return entry
  }

  function completionView({ id, doneOn, markedAt, markedById }: CompletionRow): Completion {
    return { id, doneOn, markedAt, markedBy: authorOf(store, markedById) }
  }

  function view(entry: Entry, isAdministrator: boolean): Obligation {
    const restricted = isMedical(entry) && !isAdministrator
    const proof = store.proofs.get(entry.key)
    const drills = drillsOf(store, entry)
    const others = allEntries()
      .filter((other) => other.key !== entry.key && isSameLine(other, entry))
      .filter(({ dueOn }) => dueOn <= addDays(today(), 100))
      .sort(byDueDate)

    return {
      ...entrySummary(store, entry),
      requirement: requirementView(store, entry.requirement),
      restricted,
      // The signed page of a drill or an assessment is uploaded once, there, and shows here too.
      documents: restricted
        ? []
        : [
            ...documentsOf(store, `entry:${entry.key}`, isAdministrator),
            ...[
              ...drills.map(({ id }) => `drill:${id}`),
              ...assessmentsOf(store, entry).map(({ id }) => `assessment:${id}`),
            ].flatMap((owner) => documentsOf(store, owner, isAdministrator)),
          ],
      drills: drills.map((drill) => drillSummary(store, drill)),
      notes: restricted
        ? []
        : store.entryNotes
            .filter((note) => note.entry === entry.key && !note.voided)
            .sort((a, b) => b.writtenAt.localeCompare(a.writtenAt))
            .map(({ id, body, writtenAt, writtenById }) => ({
              id,
              body,
              writtenAt,
              writtenBy: authorOf(store, writtenById),
            })),
      completion: entry.completion && !restricted ? completionView(entry.completion) : null,
      newerCertificate:
        entry.newer && !restricted
          ? {
              id: entry.newer.id,
              type: named(store.certificationTypes, entry.newer.typeId),
              issuedOn: entry.newer.issuedOn,
              expiresOn: entry.newer.expiresOn!,
            }
          : null,
      voidedCompletions: restricted
        ? []
        : store.completions.flatMap((row) =>
            row.entry === entry.key && row.voided
              ? [
                  {
                    ...completionView(row),
                    voidReason: row.voided.reason,
                    voidedAt: row.voided.at,
                    voidedBy: authorOf(store, row.voided.byId),
                  },
                ]
              : [],
          ),
      provenBy:
        proof && !restricted ? inspectionSummary(store, byId(store.inspections, proof)) : null,
      others: others.slice(-6).map((other) => entrySummary(store, other)),
    }
  }

  return {
    'GET /api/obligations': ({ query }) => {
      const month = query.get('month')
      const facilityId = query.get('facilityId')
      if (month !== null) {
        if (!isMonth(month)) throw invalid(['month', 'Enter a month as YYYY-MM.'])

        return entriesOfMonth(store, month, today())
          .filter(({ facilityIds }) => facilityId === null || facilityIds.includes(facilityId))
          .sort(byDueDate)
          .map((entry) => entrySummary(store, entry))
      }
      const staffMemberId = query.get('staffMemberId')
      const residentId = query.get('residentId')

      return entriesUntil(store, addDays(today(), DAYS_AHEAD), today())
        .filter(
          (entry) =>
            (staffMemberId === null || entry.staffMemberId === staffMemberId) &&
            (residentId === null || entry.residentId === residentId) &&
            (entry.doneOn === null || entry.doneOn >= addDays(today(), -DAYS_BACK)),
        )
        .sort(byDueDate)
        .map((entry) => entrySummary(store, entry))
    },
    'GET /api/obligations/:id': ({ params, isAdministrator }) =>
      view(entryOf(params.id), isAdministrator),
    'PATCH /api/obligations/:id': (call) => {
      const entry = openTo(call)
      const { inspectionId } = call.body
      if (inspectionId === null) store.proofs.delete(entry.key)
      else {
        const inspection = store.inspections.find(({ id, voided }) => id === inspectionId && !voided)
        if (!inspection || !entry.facilityIds.includes(inspection.facilityId)) {
          throw invalid(['inspectionId', 'Choose an inspection.'])
        }
        store.proofs.set(entry.key, inspection.id)
      }

      return view(entry, call.isAdministrator)
    },
    'POST /api/obligations/:id/documents': (call) => {
      const entry = openTo(call)
      const document = readDocument(store, call.body)
      const type = byId(store.documentTypes, document.documentTypeId)
      if (!call.isAdministrator && isRestricted(type)) {
        throw invalid(['documentTypeId', 'Choose what the file is.'])
      }

      return created(
        documentView(store, storeDocument(store, `entry:${entry.key}`, document, call.account)),
      )
    },
    'POST /api/obligations/:id/notes': (call) => {
      const entry = openTo(call)
      if (isMedical(entry)) throw forbidden()
      const fields = new Fields(call.body)
      const body = fields.text('body', 2000)
      fields.check()
      store.entryNotes.push({
        id: newId(),
        entry: entry.key,
        body,
        writtenAt: new Date().toISOString(),
        writtenById: call.account.id,
        voided: false,
      })

      return created(view(entry, call.isAdministrator))
    },
    'PATCH /api/obligations/:id/notes/:noteId': (call) => {
      const entry = openTo(call)
      const note = byId(store.entryNotes, call.params.noteId)
      if (call.body.voided === true) note.voided = true

      return view(entry, call.isAdministrator)
    },
    'POST /api/obligations/:id/completions': (call) => {
      const entry = openTo(call)
      const fields = new Fields(call.body)
      const doneOn = fields.day('doneOn')
      if (doneOn > today()) fields.reject('doneOn', 'The day it was done cannot be after today.')
      // Otherwise no later expiry date would be followed (D-069).
      if (entry.requirement.rule.type === 'until_expiry' && entry.newer === null) {
        fields.reject('doneOn', 'Record the newer certificate on the staff record first.')
      }
      if (entry.doneOn !== null) fields.reject('doneOn', 'This is marked done already.')
      fields.check()
      store.completions.push({
        id: newId(),
        entry: entry.key,
        doneOn,
        markedAt: new Date().toISOString(),
        markedById: call.account.id,
        voided: null,
      })

      return created(view(entryOf(call.params.id), call.isAdministrator))
    },
    'PATCH /api/obligations/:id/completions/:completionId': (call) => {
      openTo(call)
      const completion = byId(store.completions, call.params.completionId)
      const reason = new Fields(call.body).oneOf(
        'voidReason',
        ['by_mistake', 'wrong_day', 'wrong_proof'],
        'Choose a reason.',
      )
      if (call.body.voided === true) {
        completion.voided = { reason, at: new Date().toISOString(), byId: call.account.id }
      }

      return view(entryOf(call.params.id), call.isAdministrator)
    },

    'GET /api/dashboard': ({ isAdministrator }): Dashboard => {
      const month = monthOf(today())
      const entries = entriesOfMonth(store, month, today()).sort(byDueDate)

      return {
        month,
        houses: store.facilities
          .filter(({ active }) => active)
          .map(({ id }) => {
            const rows = entries
              .filter(({ facilityIds }) => facilityIds.includes(id))
              .map((entry) => entrySummary(store, entry))
            const inState = (state: ObligationState) => rows.filter((row) => row.state === state)

            return {
              facility: named(store.facilities, id),
              total: rows.length,
              done: inState('done').length,
              overdue: inState('overdue').length,
              due: inState('due').length,
              upcoming: inState('upcoming').length,
              firstOverdue: inState('overdue').slice(0, FIRST_OVERDUE),
            }
          }),
        expiring: isAdministrator ? expiring(store, today()) : null,
        withoutPosition: store.staff
          .filter(
            (person) =>
              person.separationDate === null &&
              !store.positionAssignments.some(
                ({ staffMemberId, startedOn, endedOn }) =>
                  staffMemberId === person.id &&
                  startedOn <= today() &&
                  (endedOn === null || endedOn >= today()),
              ),
          )
          .sort(byLastName)
          .map(({ id }) => staffName(store, id)),
      }
    },
  }
}

/** What ends in the next 90 days and was not renewed: staff certificates, house licenses. */
function expiring(store: Store, now: Day): NonNullable<Dashboard['expiring']> {
  const until = addDays(now, EXPIRING_DAYS)

  const certificates = store.certifications
    .filter(
      ({ staffMemberId, typeId, expiresOn }) =>
        expiresOn !== null &&
        expiresOn >= now &&
        expiresOn <= until &&
        byId(store.staff, staffMemberId).separationDate === null &&
        !store.certifications.some(
          (other) =>
            other.staffMemberId === staffMemberId &&
            other.typeId === typeId &&
            (other.expiresOn ?? '') > expiresOn,
        ),
    )
    .map((row) => ({
      id: row.id,
      name: byId(store.certificationTypes, row.typeId).name,
      staffMember: staffName(store, row.staffMemberId),
      facility: null,
      expiresOn: row.expiresOn!,
    }))
  const licenses = currentLicenses(store)
    .filter(({ expiresOn }) => expiresOn >= now && expiresOn <= until)
    .map(({ id, name, facilityId, expiresOn }) => ({
      id,
      name,
      staffMember: null,
      facility: named(store.facilities, facilityId),
      expiresOn,
    }))

  return [...certificates, ...licenses].sort((a, b) =>
    a.expiresOn.localeCompare(b.expiresOn),
  )
}
