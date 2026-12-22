import type {
  Author,
  DocumentType,
  ObligationSummary,
  ResidentName,
  StaffName,
  StoredDocument,
} from '@/api/planned'
import type { Resident, ResidentSummary, Stay } from '@/api/residents'
import type { StaffMember } from '@/api/staff'
import { byLastName } from '@/lib/people'
import { today as todayAt, type Day } from '@/lib/days'
import { idOf } from '@/sample/ids'
import { stateOf, type Entry } from '@/sample/obligations'
import { TIME_ZONE } from '@/sample/seed/houses'
import { found } from '@/sample/server'
import type { AssignmentRow, DocumentRow, StayRow, Store } from '@/sample/store'

/** Records as the API answers them. */

export function today(): Day {
  return todayAt(TIME_ZONE)
}

/** The day someone left for the hospital, when they are still there on a day. */
export function hospitalSince(store: Store, stayId: string, on: Day): Day | null {
  const away = store.hospitalStays.find(
    (row) =>
      row.stayId === stayId &&
      !row.voided &&
      row.leftOn <= on &&
      (row.returnedOn === null || row.returnedOn > on),
  )

  return away?.leftOn ?? null
}

export function byId<Row extends { id: string }>(rows: Row[], id: string): Row {
  return found(rows.find((row) => row.id === id))
}

export function authorOf(store: Store, userId: string): Author {
  const { id, email } = byId(store.users, userId)

  return { id, email }
}

export function named<Row extends { id: string; name: string }>(rows: Row[], id: string) {
  const { name } = byId(rows, id)

  return { id, name }
}

export function staffName(store: Store, staffId: string): StaffName {
  const { id, firstName, lastName } = byId(store.staff, staffId)

  return { id, firstName, lastName }
}

export function residentName(store: Store, residentId: string): ResidentName {
  const { id, firstName, lastName, preferredName } = byId(store.residents, residentId)

  return { id, firstName, lastName, preferredName }
}

function stayView(store: Store, row: StayRow): Stay {
  const { name, active } = byId(store.facilities, row.facilityId)

  return {
    id: row.id,
    facility: { id: row.facilityId, name, active },
    kind: row.kind,
    admittedOn: row.admittedOn,
    endedOn: row.endedOn,
    endReason: row.endReason,
    current: row.admittedOn <= today() && (row.endedOn === null || row.endedOn > today()),
  }
}

function staysOf(store: Store, residentId: string): Stay[] {
  return store.stays
    .filter((row) => row.residentId === residentId)
    .sort((a, b) => b.admittedOn.localeCompare(a.admittedOn))
    .map((row) => stayView(store, row))
}

export function residentSummaries(store: Store): ResidentSummary[] {
  return [...store.residents].sort(byLastName).map(({ id, dateOfBirth }) => ({
    ...residentName(store, id),
    dateOfBirth,
    openStay: staysOf(store, id).find(({ endedOn }) => endedOn === null) ?? null,
  }))
}

export function residentView(store: Store, residentId: string): Resident {
  const { createdAt, dateOfBirth } = byId(store.residents, residentId)
  const stays = staysOf(store, residentId)

  return {
    ...residentName(store, residentId),
    dateOfBirth,
    createdAt,
    openStay: stays.find(({ endedOn }) => endedOn === null) ?? null,
    stays,
  }
}

export function staffView(store: Store, staffId: string): StaffMember {
  const row = byId(store.staff, staffId)
  const now = today()

  function dated(rows: AssignmentRow[]) {
    return rows
      .filter(({ staffMemberId }) => staffMemberId === staffId)
      .sort((a, b) => a.startedOn.localeCompare(b.startedOn))
      .map(({ id, targetId, startedOn, endedOn }) => ({
        id,
        targetId,
        startedOn,
        endedOn,
        current:
          startedOn <= now &&
          (endedOn === null || endedOn >= now) &&
          (row.separationDate === null || row.separationDate >= now),
      }))
  }

  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    workEmail: row.workEmail,
    workPhone: row.workPhone,
    hireDate: row.hireDate,
    separationDate: row.separationDate,
    status: row.separationDate === null ? 'active' : 'separated',
    accountId: row.accountId,
    createdAt: row.createdAt,
    facilityAssignments: dated(store.houseAssignments).map(({ targetId, ...rest }) => {
      const { id, name, active } = byId(store.facilities, targetId)

      return { ...rest, facility: { id, name, active } }
    }),
    positionAssignments: dated(store.positionAssignments).map(({ targetId, ...rest }) => {
      const { id, name, active } = byId(store.positions, targetId)

      return { ...rest, position: { id, name, active } }
    }),
    certifications: store.certifications
      .filter(({ staffMemberId }) => staffMemberId === staffId)
      .map(({ id, typeId, issuedOn, expiresOn }) => {
        const type = byId(store.certificationTypes, typeId)

        return {
          id,
          type: { id: type.id, name: type.name, active: type.active },
          issuedOn,
          expiresOn,
          expired: expiresOn !== null && expiresOn < now,
        }
      })
      .sort(
        (a, b) =>
          a.type.name.localeCompare(b.type.name) ||
          (b.expiresOn ?? '').localeCompare(a.expiresOn ?? ''),
      ),
    education: store.education
      .filter(({ staffMemberId }) => staffMemberId === staffId)
      .map(({ id, level, institution }) => ({ id, level, institution })),
  }
}

/** Only administrators open these (D-061, D-068). */
export function isRestricted({ accessClass }: DocumentType): boolean {
  return accessClass === 'staff_health' || accessClass === 'staff_private'
}

export function documentView(store: Store, row: DocumentRow): StoredDocument {
  return {
    id: row.id,
    type: byId(store.documentTypes, row.typeId),
    originalName: row.originalName,
    mediaType: row.mediaType,
    size: row.size,
    documentDate: row.documentDate,
    uploadedAt: row.uploadedAt,
    uploadedBy: authorOf(store, row.uploadedById),
  }
}

/** The files of one record, the latest first, without those this person may not open. */
export function documentsOf(
  store: Store,
  owner: string,
  isAdministrator: boolean,
): StoredDocument[] {
  return store.documents
    .filter((row) => row.owner === owner && !row.voided)
    .map((row) => documentView(store, row))
    .filter(({ type }) => isAdministrator || !isRestricted(type))
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
}

export function entryId(key: string): string {
  return idOf('entry', key)
}

export function entrySummary(store: Store, entry: Entry): ObligationSummary {
  return {
    id: entryId(entry.key),
    requirement: { id: entry.requirement.id, name: entry.requirement.name },
    subject: {
      staffMember: entry.staffMemberId ? staffName(store, entry.staffMemberId) : null,
      resident: entry.residentId ? residentName(store, entry.residentId) : null,
      facility:
        entry.staffMemberId || entry.residentId
          ? null
          : named(store.facilities, entry.facilityIds[0]),
      shift: entry.shiftId ? named(store.shifts, entry.shiftId) : null,
    },
    facilities: entry.facilityIds.map((id) => named(store.facilities, id)),
    period: entry.period,
    dueOn: entry.dueOn,
    state: stateOf(entry, today()),
    doneOn: entry.doneOn,
  }
}
