import type { StaffWarning } from '@/api/planned'
import type { EducationLevel } from '@/api/staff'
import { addMonths, addDays, type Day } from '@/lib/days'
import { byLastName } from '@/lib/people'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { readDocument, storeDocument } from '@/sample/routes/documents'
import {
  administratorsOnly,
  created,
  forbidden,
  invalid,
  type Call,
  type Routes,
} from '@/sample/server'
import type { AssignmentRow, StaffRow, Store, WarningRow } from '@/sample/store'
import { authorOf, byId, documentsOf, staffView, today } from '@/sample/views'

const EDUCATION: EducationLevel[] = [
  'no_diploma',
  'high_school',
  'some_college',
  'trade_certificate',
  'associate',
  'bachelor',
  'master',
  'doctorate',
]
const WARNINGS = ['verbal_warning', 'written_warning', 'probation'] as const

const inOneYear = () => addMonths(today(), 12)

export function staffRoutes(store: Store): Routes {
  const accountActive = (person: StaffRow) =>
    store.users.some(({ id, active }) => id === person.accountId && active)

  /** The lists of positions and of certification types follow the same rules. */
  function listRoutes(path: string, rows: () => Store['positions'], taken: string): Routes {
    function checkName(fields: Fields, name: string, id?: string) {
      const used = rows().some(
        (row) => row.id !== id && row.name.toLowerCase() === name.toLowerCase(),
      )
      if (used) fields.reject('name', taken)
      fields.check()
    }

    return {
      [`GET ${path}`]: () => [...rows()].sort((a, b) => a.name.localeCompare(b.name)),
      [`POST ${path}`]: ({ body }) => {
        const fields = new Fields(body)
        const name = fields.text('name')
        checkName(fields, name)
        const row = { id: newId(), name, active: true, createdAt: new Date().toISOString() }
        rows().push(row)

        return created(row)
      },
      [`PATCH ${path}/:id`]: ({ params, body }) => {
        const row = byId(rows(), params.id)
        const fields = new Fields({ ...row, ...body })
        const name = fields.text('name')
        checkName(fields, name, row.id)

        return Object.assign(row, {
          name,
          active: typeof body.active === 'boolean' ? body.active : row.active,
        })
      },
    }
  }

  /** Dated houses and positions of a person. */
  function assignmentRoutes(
    part: string,
    rows: AssignmentRow[],
    field: string,
    targets: () => { id: string; active: boolean }[],
    words: { unknown: string; overlap: string },
  ): Routes {
    function checkDates(fields: Fields, person: StaffRow, row: AssignmentRow) {
      const { startedOn, endedOn } = row
      const left = person.separationDate
      if (startedOn < person.hireDate) {
        fields.reject('startedOn', 'The first day cannot be before the hire date.')
      }
      if (startedOn > inOneYear()) {
        fields.reject('startedOn', 'The first day cannot be more than one year from today.')
      }
      if (left && startedOn > left) {
        fields.reject('startedOn', 'The first day cannot be after the separation date.')
      }
      if (endedOn && endedOn < startedOn) {
        fields.reject('endedOn', 'The last day cannot be before the first day.')
      }
      const overlap = rows.some(
        (other) =>
          other.id !== row.id &&
          other.staffMemberId === person.id &&
          other.targetId === row.targetId &&
          other.startedOn <= (endedOn ?? '9999') &&
          startedOn <= (other.endedOn ?? '9999'),
      )
      if (overlap) fields.reject('startedOn', words.overlap)
      fields.check()
    }

    return {
      [`POST /api/staff-members/:id/${part}`]: ({ params, body }) => {
        const person = byId(store.staff, params.id)
        const fields = new Fields(body)
        const targetId = fields.text(field)
        if (!targets().some(({ id, active }) => id === targetId && active)) {
          fields.reject(field, words.unknown)
        }
        const row: AssignmentRow = {
          id: newId(),
          staffMemberId: person.id,
          targetId,
          startedOn: fields.day('startedOn'),
          endedOn: fields.optionalDay('endedOn'),
        }
        checkDates(fields, person, row)
        rows.push(row)

        return created(staffView(store, person.id))
      },
      [`PATCH /api/staff-members/:id/${part}/:entryId`]: ({ params, body }) => {
        const person = byId(store.staff, params.id)
        const row = byId(rows, params.entryId)
        if (body.voided === true) {
          rows.splice(rows.indexOf(row), 1)
          return staffView(store, person.id)
        }
        const fields = new Fields({ ...row, ...body })
        const next = {
          ...row,
          startedOn: fields.day('startedOn'),
          endedOn: fields.optionalDay('endedOn'),
        }
        checkDates(fields, person, next)
        Object.assign(row, next)

        return staffView(store, person.id)
      },
    }
  }

  function certificationDates(fields: Fields) {
    const issuedOn = fields.optionalDay('issuedOn')
    const expiresOn = fields.optionalDay('expiresOn')
    if (issuedOn && issuedOn > today()) {
      fields.reject('issuedOn', 'The issue date cannot be after today.')
    }
    if (issuedOn && expiresOn && expiresOn < issuedOn) {
      fields.reject('expiresOn', 'The expiry date cannot be before the issue date.')
    }
    if (expiresOn && expiresOn > addMonths(today(), 240)) {
      fields.reject('expiresOn', 'The expiry date cannot be more than 20 years from today.')
    }

    return { issuedOn, expiresOn }
  }

  function details(fields: Fields) {
    const values = {
      firstName: fields.text('firstName', 100),
      lastName: fields.text('lastName', 100),
      workEmail: fields.optional('workEmail', 254),
      workPhone: fields.optional('workPhone', 50),
      hireDate: fields.day('hireDate'),
    }
    if (values.workEmail && !/^\S+@\S+\.\S+$/.test(values.workEmail)) {
      fields.reject('workEmail', 'This value is not a valid email address.')
    }
    if (values.hireDate < '1950-01-01' || values.hireDate > inOneYear()) {
      fields.reject('hireDate', 'The hire date must be between 1950-01-01 and one year from today.')
    }

    return values
  }

  /** Only administrators link, replace or unlink a login (D-061). */
  function accountIn({ body, isAdministrator }: Call, fields: Fields, person?: StaffRow) {
    if (body.accountId === undefined || body.accountId === null) return person?.accountId ?? null
    const accountId = fields.optional('accountId')
    if (accountId === (person?.accountId ?? null)) return accountId
    if (!isAdministrator) throw forbidden()
    if (accountId && !store.users.some(({ id }) => id === accountId)) {
      fields.reject('accountId', 'Unknown account.')
    }
    if (accountId && store.staff.some((other) => other.accountId === accountId)) {
      fields.reject('accountId', 'This account is already linked to another staff member.')
    }
    if (accountId && person?.separationDate) {
      fields.reject('accountId', 'A separated staff member cannot be given an account.')
    }

    return accountId
  }

  function separation(call: Call, fields: Fields, person: StaffRow, hireDate: Day) {
    const { body, account, isAdministrator } = call
    if (body.separationDate === undefined || body.separationDate === null) {
      return person.separationDate
    }
    const day = fields.optionalDay('separationDate')
    if (day === null) return null
    if (person.separationDate === null && accountActive(person) && !isAdministrator) {
      throw forbidden()
    }
    if (person.accountId === account.id) {
      throw invalid([
        'separationDate',
        'You cannot record your own separation. Ask another administrator.',
      ])
    }
    if (day < hireDate) {
      fields.reject('separationDate', 'The separation date cannot be before the hire date.')
    }
    if (day > today()) {
      fields.reject('separationDate', 'The separation date cannot be after today.')
    }

    return day
  }

  function warningView(row: WarningRow): StaffWarning {
    const [document] = documentsOf(store, `warning:${row.id}`, true)

    return { id: row.id, kind: row.kind, givenOn: row.givenOn, document: document ?? null }
  }

  function warningsOf(staffId: string): StaffWarning[] {
    return store.warnings
      .filter(({ staffMemberId }) => staffMemberId === staffId)
      .sort((a, b) => b.givenOn.localeCompare(a.givenOn))
      .map(warningView)
  }

  return {
    ...listRoutes('/api/positions', () => store.positions, 'Another position already uses this name.'),
    ...listRoutes(
      '/api/certification-types',
      () => store.certificationTypes,
      'Another certification type already uses this name.',
    ),
    ...assignmentRoutes(
      'facility-assignments',
      store.houseAssignments,
      'facilityId',
      () => store.facilities,
      {
        unknown: 'Unknown or inactive location.',
        overlap: 'This person is already assigned to this location on some of these days.',
      },
    ),
    ...assignmentRoutes(
      'position-assignments',
      store.positionAssignments,
      'positionId',
      () => store.positions,
      {
        unknown: 'Unknown or inactive position.',
        overlap: 'This person already holds this position on some of these days.',
      },
    ),

    'GET /api/staff-members': () =>
      [...store.staff].sort(byLastName).map(({ id }) => staffView(store, id)),
    'GET /api/staff-members/:id': ({ params }) => staffView(store, params.id),
    'POST /api/staff-members': (call) => {
      const fields = new Fields(call.body)
      const row: StaffRow = {
        id: newId(),
        ...details(fields),
        accountId: accountIn(call, fields),
        separationDate: null,
        createdAt: new Date().toISOString(),
      }
      fields.check()
      store.staff.push(row)

      return created(staffView(store, row.id))
    },
    'PATCH /api/staff-members/:id': (call) => {
      const person = byId(store.staff, call.params.id)
      const fields = new Fields({ ...person, ...call.body })
      const values = details(fields)
      const accountId = accountIn(call, fields, person)
      const separationDate = separation(call, fields, person, values.hireDate)
      fields.check()
      if (separationDate !== null && person.separationDate === null) {
        const login = store.users.find(({ id }) => id === accountId)
        if (login) login.active = false
      }
      Object.assign(person, { ...values, accountId, separationDate })

      return staffView(store, person.id)
    },

    'POST /api/staff-members/:id/certifications': ({ params, body }) => {
      const person = byId(store.staff, params.id)
      const fields = new Fields(body)
      const typeId = fields.text('certificationTypeId')
      if (!store.certificationTypes.some(({ id, active }) => id === typeId && active)) {
        fields.reject('certificationTypeId', 'Unknown or inactive certification.')
      }
      const dates = certificationDates(fields)
      fields.check()
      store.certifications.push({ id: newId(), staffMemberId: person.id, typeId, ...dates })

      return created(staffView(store, person.id))
    },
    'PATCH /api/staff-members/:id/certifications/:entryId': ({ params, body }) => {
      const row = byId(store.certifications, params.entryId)
      if (body.voided === true) {
        store.certifications.splice(store.certifications.indexOf(row), 1)
      } else {
        const fields = new Fields({ ...row, ...body })
        const dates = certificationDates(fields)
        fields.check()
        Object.assign(row, dates)
      }

      return staffView(store, params.id)
    },

    'POST /api/staff-members/:id/education': ({ params, body }) => {
      const person = byId(store.staff, params.id)
      const fields = new Fields(body)
      const row = {
        id: newId(),
        staffMemberId: person.id,
        level: fields.oneOf('level', EDUCATION, 'Unknown education level.'),
        institution: fields.optional('institution'),
      }
      fields.check()
      store.education.push(row)

      return created(staffView(store, person.id))
    },
    'PATCH /api/staff-members/:id/education/:entryId': ({ params, body }) => {
      const row = byId(store.education, params.entryId)
      if (body.voided === true) {
        store.education.splice(store.education.indexOf(row), 1)
      } else {
        const fields = new Fields({ ...row, ...body })
        const level = fields.oneOf('level', EDUCATION, 'Unknown education level.')
        const institution = fields.optional('institution')
        fields.check()
        Object.assign(row, { level, institution })
      }

      return staffView(store, params.id)
    },

    'GET /api/staff-members/:id/warnings': administratorsOnly(({ params }) => {
      byId(store.staff, params.id)

      return warningsOf(params.id)
    }),
    'POST /api/staff-members/:id/warnings': administratorsOnly(({ params, body, account }) => {
      const person = byId(store.staff, params.id)
      const fields = new Fields(body)
      const row: WarningRow = {
        id: newId(),
        staffMemberId: person.id,
        kind: fields.oneOf('kind', WARNINGS, 'Choose what it is.'),
        givenOn: fields.day('givenOn'),
      }
      if (row.givenOn > today()) fields.reject('givenOn', 'The date cannot be after today.')
      if (row.givenOn && row.givenOn < person.hireDate) {
        fields.reject('givenOn', 'The date cannot be before the hire date.')
      }
      fields.check()
      if (body.document) {
        const file = readDocument(store, body.document as Record<string, unknown>, 'document')
        storeDocument(store, `warning:${row.id}`, file, account)
      }
      store.warnings.push(row)

      return created(warningView(row))
    }),
    'PATCH /api/staff-members/:id/warnings/:warningId': administratorsOnly(({ params, body }) => {
      const row = byId(store.warnings, params.warningId)
      if (body.voided === true) store.warnings.splice(store.warnings.indexOf(row), 1)

      return warningsOf(params.id)
    }),

    'GET /api/staff-members/:id/final-note': administratorsOnly(({ params }) => {
      byId(store.staff, params.id)

      return finalNoteView(store, params.id)
    }),
    'PATCH /api/staff-members/:id/final-note': administratorsOnly(({ params, body, account }) => {
      const person = byId(store.staff, params.id)
      const fields = new Fields(body)
      const text = fields.optional('body', 2000)
      if (person.separationDate === null) {
        fields.reject('body', 'A final note is written once someone has left.')
      }
      fields.check()
      if (text === null) {
        store.finalNotes.delete(person.id)
      } else {
        store.finalNotes.set(person.id, {
          body: text,
          updatedAt: new Date().toISOString(),
          updatedById: account.id,
        })
      }

      return finalNoteView(store, person.id)
    }),
  }
}

function finalNoteView(store: Store, staffId: string) {
  const note = store.finalNotes.get(staffId)

  return note
    ? {
        body: note.body,
        updatedAt: note.updatedAt,
        updatedBy: authorOf(store, note.updatedById),
      }
    : { body: null, updatedAt: null, updatedBy: null }
}

/** Whether someone is employed on a day. Their last day still counts. */
export function employedOn(person: StaffRow, day: Day): boolean {
  return (
    person.hireDate <= day &&
    (person.separationDate === null || day < addDays(person.separationDate, 1))
  )
}
