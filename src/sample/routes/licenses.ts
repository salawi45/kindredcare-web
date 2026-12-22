import type {
  HouseClosure,
  HouseStatuses,
  HouseStatusRecord,
  HouseStatusSummary,
  License,
  LicenseSummary,
} from '@/api/planned'
import { addDays, daysBetween, type Day } from '@/lib/days'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { readDocument, storeDocument } from '@/sample/routes/documents'
import { administratorsOnly, created, type Routes } from '@/sample/server'
import type { HouseStatusRow, LicenseRow, Store } from '@/sample/store'
import { authorOf, byId, documentsOf, documentView, named, today } from '@/sample/views'

/** The licenses of a house that count: the latest of each name. */
export function currentLicenses(store: Store): LicenseRow[] {
  return store.licenses.filter((row) => !row.voided && !isReplaced(store, row))
}

function isReplaced(store: Store, row: LicenseRow): boolean {
  return store.licenses.some(
    (other) =>
      !other.voided &&
      other.facilityId === row.facilityId &&
      other.name.toLowerCase() === row.name.toLowerCase() &&
      other.expiresOn > row.expiresOn,
  )
}

/** The licenses of a house, and whether it is open. Administrators change both. */
export function licenseRoutes(store: Store): Routes {
  const licensesOf = (facilityId: string) => {
    byId(store.facilities, facilityId)

    return store.licenses.filter((row) => row.facilityId === facilityId && !row.voided)
  }
  const statusesOf = (facilityId: string) => {
    byId(store.facilities, facilityId)

    return store.houseStatuses
      .filter((row) => row.facilityId === facilityId && !row.voided)
      .sort((a, b) => b.startedOn.localeCompare(a.startedOn))
  }

  function licenseSummary(row: LicenseRow): LicenseSummary {
    const { id, name, effectiveOn, expiresOn, startDaysBefore } = row

    return {
      id,
      name,
      effectiveOn,
      expiresOn,
      startDaysBefore,
      startOn: addDays(expiresOn, -startDaysBefore),
      replaced: isReplaced(store, row),
    }
  }

  function licenseView(row: LicenseRow, isAdministrator: boolean): License {
    return {
      ...licenseSummary(row),
      facility: named(store.facilities, row.facilityId),
      recordedAt: row.recordedAt,
      recordedBy: authorOf(store, row.recordedById),
      documents: documentsOf(store, `license:${row.id}`, isAdministrator),
    }
  }

  function licenseValues(body: Record<string, unknown>) {
    const fields = new Fields(body)
    const read = {
      name: fields.text('name'),
      effectiveOn: fields.optionalDay('effectiveOn'),
      expiresOn: fields.day('expiresOn'),
      startDaysBefore: fields.number('startDaysBefore', 0, 365),
    }
    if (read.effectiveOn && read.expiresOn && read.expiresOn <= read.effectiveOn) {
      fields.reject('expiresOn', 'It cannot end before it starts.')
    }
    fields.check()

    return read
  }

  function statusSummary(row: HouseStatusRow): HouseStatusSummary {
    const { id, status, reason, startedOn, expectedReopeningOn } = row

    return { id, status, reason, startedOn, expectedReopeningOn }
  }

  function statusView(row: HouseStatusRow, isAdministrator: boolean): HouseStatusRecord {
    return {
      ...statusSummary(row),
      facility: named(store.facilities, row.facilityId),
      documents: documentsOf(store, `closure:${row.id}`, isAdministrator),
    }
  }

  function daysWithoutResident(facilityId: string, on: Day): number | null {
    const stays = store.stays.filter(
      (stay) => stay.facilityId === facilityId && stay.admittedOn <= on,
    )
    if (stays.some(({ endedOn }) => endedOn === null || endedOn > on)) return null
    const last = stays.map(({ endedOn }) => endedOn ?? on).sort().at(-1)

    return last ? daysBetween(last, on) : null
  }

  return {
    'GET /api/facilities/:id/licenses': ({ params }) =>
      licensesOf(params.id)
        .map(licenseSummary)
        .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn)),
    'POST /api/facilities/:id/licenses': administratorsOnly(({ params, body, account }) => {
      const { id: facilityId } = byId(store.facilities, params.id)
      const row: LicenseRow = {
        id: newId(),
        facilityId,
        ...licenseValues(body),
        recordedAt: new Date().toISOString(),
        recordedById: account.id,
        voided: false,
      }
      store.licenses.push(row)

      return created(licenseView(row, true))
    }),
    'GET /api/facilities/:id/licenses/:licenseId': ({ params, isAdministrator }) =>
      licenseView(byId(licensesOf(params.id), params.licenseId), isAdministrator),
    'PATCH /api/facilities/:id/licenses/:licenseId': administratorsOnly(({ params, body }) => {
      const row = byId(licensesOf(params.id), params.licenseId)
      if (body.voided === true) row.voided = true
      else Object.assign(row, licenseValues(body))

      return licenseView(row, true)
    }),
    'POST /api/facilities/:id/licenses/:licenseId/documents': administratorsOnly(
      ({ params, body, account }) => {
        const { id } = byId(licensesOf(params.id), params.licenseId)
        const file = readDocument(store, body)

        return created(documentView(store, storeDocument(store, `license:${id}`, file, account)))
      },
    ),

    'GET /api/facility-closures': () =>
      store.facilities.flatMap(({ id }): HouseClosure[] => {
        // A change can't start after today, so the latest is where the house stands.
        const [now] = statusesOf(id)

        return now && now.status !== 'open'
          ? [{ ...statusSummary(now), facility: named(store.facilities, id) }]
          : []
      }),
    'GET /api/facilities/:id/statuses': ({ params }) => {
      const answer: HouseStatuses = {
        statuses: statusesOf(params.id).map(statusSummary),
        daysWithoutResident: daysWithoutResident(params.id, today()),
      }

      return answer
    },
    'POST /api/facilities/:id/statuses': administratorsOnly(({ params, body }) => {
      const [latest] = statusesOf(params.id)
      const fields = new Fields(body)
      const status = fields.oneOf(
        'status',
        ['open', 'temporarily_closed', 'closed'],
        'Choose a status.',
      )
      const reason = status === 'open' ? fields.optional('reason') : fields.text('reason')
      const startedOn = fields.day('startedOn')
      const expectedReopeningOn =
        status === 'temporarily_closed' ? fields.optionalDay('expectedReopeningOn') : null
      if (startedOn > today()) fields.reject('startedOn', 'The date cannot be after today.')
      if (latest && startedOn && startedOn <= latest.startedOn) {
        fields.reject('startedOn', 'The date has to be after the last change.')
      }
      if (status === (latest?.status ?? 'open')) {
        fields.reject('status', 'This is already the status.')
      }
      if (expectedReopeningOn && expectedReopeningOn <= startedOn) {
        fields.reject('expectedReopeningOn', 'It cannot reopen before it closes.')
      }
      fields.check()
      const row: HouseStatusRow = {
        id: newId(),
        facilityId: params.id,
        status,
        reason,
        startedOn,
        expectedReopeningOn,
        voided: false,
      }
      store.houseStatuses.push(row)

      return created(statusView(row, true))
    }),
    'GET /api/facilities/:id/statuses/:statusId': ({ params, isAdministrator }) =>
      statusView(byId(statusesOf(params.id), params.statusId), isAdministrator),
    'PATCH /api/facilities/:id/statuses/:statusId': administratorsOnly(({ params, body }) => {
      const row = byId(statusesOf(params.id), params.statusId)
      if (body.voided === true) row.voided = true

      return statusView(row, true)
    }),
    'POST /api/facilities/:id/statuses/:statusId/documents': administratorsOnly(
      ({ params, body, account }) => {
        const { id } = byId(statusesOf(params.id), params.statusId)
        const file = readDocument(store, body)

        return created(documentView(store, storeDocument(store, `closure:${id}`, file, account)))
      },
    ),
  }
}
