import type { HouseNote, Occupancy, ResidentContact, RoomAssignment } from '@/api/planned'
import type { Stay } from '@/api/residents'
import { addMonths, longDay, type Day } from '@/lib/days'
import { byLastName } from '@/lib/people'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { created, found, invalid, type Routes } from '@/sample/server'
import type { ResidentRow, RoomAssignmentRow, StayRow, Store } from '@/sample/store'
import {
  authorOf,
  byId,
  named,
  residentName,
  residentSummaries,
  residentView,
  today,
} from '@/sample/views'

const KINDS = ['long_term', 'respite', 'emergency_placement'] as const
const END_REASONS = ['discharge', 'transfer', 'death'] as const
const AUTHORITIES = ['health_care_agent', 'guardian', 'power_of_attorney', 'pays_bills'] as const

const FAR = '9999-12-31'

export function residentRoutes(store: Store): Routes {
  function details(fields: Fields): Omit<ResidentRow, 'id' | 'createdAt'> {
    const values = {
      firstName: fields.text('firstName', 100),
      lastName: fields.text('lastName', 100),
      preferredName: fields.optional('preferredName', 100),
      dateOfBirth: fields.day('dateOfBirth'),
    }
    if (values.dateOfBirth && (values.dateOfBirth < '1900-01-01' || values.dateOfBirth > today())) {
      fields.reject('dateOfBirth', 'The date of birth must be between 1900-01-01 and today.')
    }

    return values
  }

  function checkStay(fields: Fields, stay: StayRow) {
    if (stay.admittedOn < '1950-01-01' || stay.admittedOn > addMonths(today(), 12)) {
      fields.reject(
        'admittedOn',
        'The move-in day must be between 1950-01-01 and one year from today.',
      )
    }
    if (stay.endedOn && stay.endedOn < stay.admittedOn) {
      fields.reject('endedOn', 'The move-out day cannot be before the move-in day.')
    }
    if (stay.endedOn && stay.endedOn > today()) {
      fields.reject('endedOn', 'The move-out day cannot be after today at this location.')
    }
    const overlap = store.stays.some(
      (other) =>
        other.id !== stay.id &&
        other.residentId === stay.residentId &&
        other.admittedOn < (stay.endedOn ?? FAR) &&
        stay.admittedOn < (other.endedOn ?? FAR),
    )
    if (overlap) {
      fields.reject('admittedOn', 'This person already has a stay on some of these days.')
    }
    fields.check()
  }

  function roomsOf(residentId: string): RoomAssignment[] {
    const stays = store.stays.filter((stay) => stay.residentId === residentId)

    return store.roomAssignments
      .filter(({ stayId }) => stays.some(({ id }) => id === stayId))
      .sort((a, b) => b.startedOn.localeCompare(a.startedOn))
      .map(({ id, stayId, roomId, bed, startedOn, endedOn }) => ({
        id,
        residencyId: stayId,
        room: named(store.rooms, roomId),
        bed,
        startedOn,
        endedOn,
      }))
  }

  function assignRoom(stay: StayRow, body: Record<string, unknown>) {
    const fields = new Fields(body)
    const startedOn = fields.day('startedOn')
    const bed = fields.number('bed', 1, 2) as 1 | 2
    const room = store.rooms.find(({ id, active }) => id === body.roomId && active)
    if (!room || room.facilityId !== stay.facilityId || bed > room.beds) {
      fields.reject('roomId', 'Choose a room and a bed of this house.')
    }
    if (startedOn && startedOn < stay.admittedOn) {
      fields.reject('startedOn', 'The first day in a room cannot be before the move-in day.')
    }
    fields.check()

    const own = store.roomAssignments.filter(({ stayId }) => stayId === stay.id)
    const later = own.find((row) => row.startedOn > startedOn)
    if (later) {
      throw invalid(['startedOn', `They change room on ${longDay(later.startedOn)}. Choose a later day.`])
    }
    // The last day in a room is the day someone else can move in.
    const taken = store.roomAssignments.some(
      (row) =>
        row.stayId !== stay.id &&
        row.roomId === room!.id &&
        row.bed === bed &&
        (row.endedOn ?? FAR) > startedOn,
    )
    if (taken) throw invalid(['roomId', 'This bed is taken. Choose another one.'])

    const current = own.find(({ endedOn }) => endedOn === null)
    if (current?.roomId === room!.id && current.bed === bed) {
      throw invalid(['roomId', 'They already have this bed.'])
    }
    if (current && current.startedOn === startedOn) {
      // Corrected on the first day: there is nothing to keep of the room before.
      store.roomAssignments.splice(store.roomAssignments.indexOf(current), 1)
    } else if (current) {
      current.endedOn = startedOn
    }
    store.roomAssignments.push({
      id: newId(),
      stayId: stay.id,
      roomId: room!.id,
      bed,
      startedOn,
      endedOn: null,
    })
  }

  /** The day they left for the hospital, when they are still there on a day. */
  function awaySince(stayId: string, on: Day): Day | null {
    const away = store.hospitalStays.find(
      (row) =>
        row.stayId === stayId &&
        !row.voided &&
        row.leftOn <= on &&
        (row.returnedOn === null || row.returnedOn > on),
    )

    return away?.leftOn ?? null
  }

  function occupancy(facilityId: string, on: Day): Occupancy {
    const stays = store.stays.filter(
      (stay) =>
        stay.facilityId === facilityId &&
        stay.admittedOn <= on &&
        (stay.endedOn === null || stay.endedOn > on),
    )
    const isThere = (row: RoomAssignmentRow) =>
      row.startedOn <= on && (row.endedOn === null || row.endedOn > on)

    return {
      facility: named(store.facilities, facilityId),
      on,
      rooms: store.rooms
        .filter((room) => room.facilityId === facilityId && room.active)
        .sort((a, b) => a.name.localeCompare(b.name, 'en-US', { numeric: true }))
        .map((room) => ({
          id: room.id,
          name: room.name,
          beds: ([1, 2] as const).slice(0, room.beds).map((bed) => {
            const rows = store.roomAssignments.filter(
              (row) => row.roomId === room.id && row.bed === bed,
            )
            const now = rows.find(isThere)
            const next = rows
              .filter(({ startedOn }) => startedOn > on)
              .sort((a, b) => a.startedOn.localeCompare(b.startedOn))[0]

            return {
              bed,
              resident: now
                ? residentName(store, byId(store.stays, now.stayId).residentId)
                : null,
              startedOn: now?.startedOn ?? null,
              endedOn: now?.endedOn ?? null,
              nextStartsOn: next?.startedOn ?? null,
              awaySince: now ? awaySince(now.stayId, on) : null,
            }
          }),
        })),
      withoutRoom: stays
        .filter((stay) => !store.roomAssignments.some((row) => row.stayId === stay.id && isThere(row)))
        .map((stay) => residentName(store, stay.residentId))
        .sort(byLastName),
    }
  }

  function contactValues(fields: Fields): Omit<ResidentContact, 'id'> {
    const values = {
      name: fields.text('name'),
      relationship: fields.text('relationship', 100),
      phone: fields.text('phone', 50),
      email: fields.optional('email', 254),
      emergencyOrder: fields.has('emergencyOrder') ? fields.number('emergencyOrder', 1, 9) : null,
      authority: fields.has('authority')
        ? fields.oneOf('authority', AUTHORITIES, 'Choose what they may sign for.')
        : null,
    }
    if (values.email && !/^\S+@\S+\.\S+$/.test(values.email)) {
      fields.reject('email', 'This value is not a valid email address.')
    }
    fields.check()

    return values
  }

  function contactsOf(residentId: string): ResidentContact[] {
    return store.contacts
      .filter((contact) => contact.residentId === residentId)
      .sort(
        (a, b) =>
          (a.emergencyOrder ?? 99) - (b.emergencyOrder ?? 99) || a.name.localeCompare(b.name),
      )
      .map(({ id, name, relationship, phone, email, emergencyOrder, authority }) => ({
        id,
        name,
        relationship,
        phone,
        email,
        emergencyOrder,
        authority,
      }))
  }

  /** Every note that was not voided, with the resident it is about. */
  function allNotes(): HouseNote[] {
    return store.notes
      .filter(({ voided }) => !voided)
      .map((note) => ({
        id: note.id,
        residencyId: note.stayId,
        kind: note.kind,
        day: note.day,
        body: note.body,
        writtenAt: note.writtenAt,
        writtenBy: authorOf(store, note.writtenById),
        resident: residentName(store, byId(store.stays, note.stayId).residentId),
      }))
  }

  function notesOf(residentId: string) {
    return allNotes()
      .filter(({ resident }) => resident.id === residentId)
      .sort((a, b) => b.day.localeCompare(a.day) || b.writtenAt.localeCompare(a.writtenAt))
      .map(({ id, residencyId, kind, day, body, writtenAt, writtenBy }) => ({
        id,
        residencyId,
        kind,
        day,
        body,
        writtenAt,
        writtenBy,
      }))
  }

  function stayOf(residentId: string, stayId: string): StayRow {
    byId(store.residents, residentId)

    return byId(
      store.stays.filter((stay) => stay.residentId === residentId),
      stayId,
    )
  }

  return {
    'GET /api/residents': ({ query }) => {
      const facilityId = query.get('facilityId')

      return residentSummaries(store).filter(
        ({ openStay }) => facilityId === null || openStay?.facility.id === facilityId,
      )
    },
    'GET /api/residents/:id': ({ params }) => residentView(store, params.id),
    'POST /api/residents': ({ body }) => {
      const fields = new Fields(body)
      const row = { id: newId(), ...details(fields), createdAt: new Date().toISOString() }
      fields.check()
      store.residents.push(row)

      return created(residentView(store, row.id))
    },
    'PATCH /api/residents/:id': ({ params, body }) => {
      const row = byId(store.residents, params.id)
      const fields = new Fields({ ...row, ...body })
      const values = details(fields)
      fields.check()
      Object.assign(row, values)

      return residentView(store, row.id)
    },

    'POST /api/residents/:id/stays': ({ params, body }) => {
      byId(store.residents, params.id)
      const fields = new Fields(body)
      const facility = store.facilities.find(({ id, active }) => id === body.facilityId && active)
      if (!facility) fields.reject('facilityId', 'Unknown or inactive location.')
      const stay: StayRow = {
        id: newId(),
        residentId: params.id,
        facilityId: facility?.id ?? '',
        kind: fields.oneOf('kind', KINDS, 'Choose long_term, respite or emergency_placement.'),
        admittedOn: fields.day('admittedOn'),
        endedOn: null,
        endReason: null,
      }
      checkStay(fields, stay)
      store.stays.push(stay)

      return created(residentView(store, params.id))
    },
    'PATCH /api/residents/:id/stays/:stayId': ({ params, body }) => {
      const stay = stayOf(params.id, params.stayId)
      if (body.voided === true) {
        store.stays.splice(store.stays.indexOf(stay), 1)
        store.roomAssignments = store.roomAssignments.filter(({ stayId }) => stayId !== stay.id)

        return residentView(store, params.id)
      }
      const fields = new Fields({ ...stay, ...body })
      const endedOn = fields.optionalDay('endedOn')
      const next: StayRow = {
        ...stay,
        kind: fields.oneOf('kind', KINDS, 'Choose long_term, respite or emergency_placement.'),
        admittedOn: fields.day('admittedOn'),
        endedOn,
        endReason: endedOn
          ? fields.oneOf<NonNullable<Stay['endReason']>>(
              'endReason',
              END_REASONS,
              'Choose discharge, transfer or death.',
            )
          : null,
      }
      const rooms = store.roomAssignments.filter(({ stayId }) => stayId === stay.id)
      if (endedOn && rooms.some(({ startedOn }) => startedOn > endedOn)) {
        fields.reject('endedOn', 'The move-out day cannot be before the last change of room.')
      }
      checkStay(fields, next)
      // The room ends with the stay, and the bed is free from that day.
      for (const room of rooms) {
        if (room.endedOn === null || room.endedOn === stay.endedOn) room.endedOn = endedOn
      }
      Object.assign(stay, next)

      return residentView(store, params.id)
    },

    'GET /api/residents/:id/rooms': ({ params }) => {
      byId(store.residents, params.id)

      return roomsOf(params.id)
    },
    'POST /api/residents/:id/stays/:stayId/rooms': ({ params, body }) => {
      assignRoom(stayOf(params.id, params.stayId), body)

      return created(roomsOf(params.id))
    },
    'GET /api/occupancy': ({ query }) => {
      const on = new Fields({ on: query.get('on') }).optionalDay('on') ?? today()
      const facilityId = query.get('facilityId')

      return store.facilities
        .filter(({ id, active }) => (facilityId ? id === facilityId : active))
        .map(({ id }) => occupancy(id, on))
    },

    'GET /api/residents/:id/contacts': ({ params }) => {
      byId(store.residents, params.id)

      return contactsOf(params.id)
    },
    'POST /api/residents/:id/contacts': ({ params, body }) => {
      byId(store.residents, params.id)
      const contact = { id: newId(), ...contactValues(new Fields(body)) }
      store.contacts.push({ ...contact, residentId: params.id })

      return created(contact)
    },
    'PATCH /api/residents/:id/contacts/:contactId': ({ params, body }) => {
      const contact = byId(store.contacts, params.contactId)
      Object.assign(contact, contactValues(new Fields({ ...contact, ...body })))

      return found(contactsOf(params.id).find(({ id }) => id === contact.id))
    },

    'GET /api/residents/:id/notes': ({ params }) => {
      byId(store.residents, params.id)

      return notesOf(params.id)
    },
    'POST /api/residents/:id/notes': ({ params, body, account }) => {
      byId(store.residents, params.id)
      const fields = new Fields(body)
      const kind = fields.oneOf('kind', ['admission', 'day'], 'Choose what the note is about.')
      const day = fields.day('day')
      const text = fields.text('body', 2000)
      fields.check()
      const stay = store.stays.find(
        (row) =>
          row.residentId === params.id &&
          row.admittedOn <= day &&
          (row.endedOn === null || row.endedOn >= day),
      )
      if (!stay) throw invalid(['day', 'The day must be during the stay.'])
      const written = store.notes.some(
        (note) => note.stayId === stay.id && note.kind === 'admission' && !note.voided,
      )
      if (kind === 'admission' && written) {
        throw invalid(['kind', 'This stay already has an admission note.'])
      }
      const id = newId()
      store.notes.push({
        id,
        stayId: stay.id,
        kind,
        day,
        body: text,
        writtenAt: new Date().toISOString(),
        writtenById: account.id,
        voided: false,
      })

      return created(found(notesOf(params.id).find((note) => note.id === id)))
    },
    'PATCH /api/residents/:id/notes/:noteId': ({ params, body }) => {
      const note = byId(store.notes, params.noteId)
      if (body.voided === true) note.voided = true

      return notesOf(params.id)
    },
    'GET /api/facilities/:id/notes': ({ params, query }) => {
      byId(store.facilities, params.id)
      const day = query.get('day') ?? today()

      return allNotes()
        .filter(
          (note) =>
            note.day === day && byId(store.stays, note.residencyId).facilityId === params.id,
        )
        .sort((a, b) => byLastName(a.resident, b.resident))
    },
  }
}
