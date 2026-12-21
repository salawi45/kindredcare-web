import type { Facility } from '@/api/facilities'
import type { Room } from '@/api/rooms'
import type { Shift } from '@/api/shifts'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { administratorsOnly, created, type Routes } from '@/sample/server'
import type { Store } from '@/sample/store'
import { byId } from '@/sample/views'

const byNumber = new Intl.Collator('en-US', { numeric: true, sensitivity: 'base' })

/** Locations with their rooms and shifts, as the contract has them. */
export function houseRoutes(store: Store): Routes {
  function roomsOf(facilityId: string) {
    byId(store.facilities, facilityId)

    return store.rooms
      .filter((room) => room.facilityId === facilityId)
      .sort((a, b) => byNumber.compare(a.name, b.name))
  }

  function shiftsOf(facilityId: string) {
    byId(store.facilities, facilityId)

    return store.shifts
      .filter((shift) => shift.facilityId === facilityId)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.name.localeCompare(b.name))
  }

  /** Names are unique among the active rooms, or the active shifts, of a house. */
  function checkName(
    fields: Fields,
    item: { id: string; name: string; active: boolean },
    others: { id: string; name: string; active: boolean }[],
    kind: 'room' | 'shift',
  ) {
    const taken = others.some(
      (other) =>
        other.id !== item.id &&
        other.active &&
        other.name.toLowerCase() === item.name.toLowerCase(),
    )
    if (item.active && taken) {
      fields.reject('name', `Another active ${kind} of this house has this name.`)
    }
    fields.check()
  }

  return {
    'GET /api/facilities': () =>
      [...store.facilities].sort((a, b) => a.name.localeCompare(b.name)),
    'GET /api/facilities/:id': ({ params }) => byId(store.facilities, params.id),
    'POST /api/facilities': administratorsOnly(({ body }) => {
      const facility: Facility = {
        id: newId(),
        ...facilityValues(new Fields(body), store),
        active: true,
        createdAt: new Date().toISOString(),
      }
      store.facilities.push(facility)

      return created(facility)
    }),
    'PATCH /api/facilities/:id': administratorsOnly(({ params, body }) => {
      const facility = byId(store.facilities, params.id)
      Object.assign(facility, facilityValues(new Fields({ ...facility, ...body }), store, facility.id))
      if (typeof body.active === 'boolean') facility.active = body.active

      return facility
    }),

    'GET /api/facilities/:id/rooms': ({ params }) => roomsOf(params.id).map(roomView),
    'POST /api/facilities/:id/rooms': administratorsOnly(({ params, body }) => {
      const others = roomsOf(params.id)
      const fields = new Fields(body)
      const room = {
        id: newId(),
        facilityId: params.id,
        name: fields.text('name'),
        beds: fields.number('beds', 1, 2),
        active: true,
        createdAt: new Date().toISOString(),
      }
      checkName(fields, room, others, 'room')
      store.rooms.push(room)

      return created(roomView(room))
    }),
    'PATCH /api/facilities/:id/rooms/:roomId': administratorsOnly(({ params, body }) => {
      const room = byId(roomsOf(params.id), params.roomId)
      const fields = new Fields({ ...room, ...body })
      const next = {
        ...room,
        name: fields.text('name'),
        beds: fields.number('beds', 1, 2),
        active: typeof body.active === 'boolean' ? body.active : room.active,
      }
      const used = store.roomAssignments.filter(
        ({ roomId, endedOn }) => roomId === room.id && endedOn === null,
      )
      if (used.some(({ bed }) => !next.active || bed > next.beds)) {
        fields.reject('beds', 'Someone lives in this room. Move them to another room first.')
      }
      checkName(fields, next, roomsOf(params.id), 'room')

      return roomView(Object.assign(room, next))
    }),

    'GET /api/facilities/:id/shifts': ({ params }) => shiftsOf(params.id).map(shiftView),
    'POST /api/facilities/:id/shifts': administratorsOnly(({ params, body }) => {
      const others = shiftsOf(params.id)
      const fields = new Fields(body)
      const startsAt = fields.text('startsAt')
      const endsAt = fields.text('endsAt')
      if (startsAt === endsAt) {
        fields.reject('endsAt', 'A shift cannot start and end at the same time.')
      }
      const shift = {
        id: newId(),
        facilityId: params.id,
        name: fields.text('name'),
        startsAt,
        endsAt,
        endsNextDay: endsAt < startsAt,
        peopleNeeded: fields.number('peopleNeeded', 1, 20),
        active: true,
        createdAt: new Date().toISOString(),
      }
      checkName(fields, shift, others, 'shift')
      store.shifts.push(shift)

      return created(shiftView(shift))
    }),
    'PATCH /api/facilities/:id/shifts/:shiftId': administratorsOnly(({ params, body }) => {
      const shift = byId(shiftsOf(params.id), params.shiftId)
      const fields = new Fields({ ...shift, ...body })
      const next = {
        ...shift,
        name: fields.text('name'),
        peopleNeeded: fields.number('peopleNeeded', 1, 20),
        active: typeof body.active === 'boolean' ? body.active : shift.active,
      }
      checkName(fields, next, shiftsOf(params.id), 'shift')

      return shiftView(Object.assign(shift, next))
    }),
  }
}

function facilityValues(fields: Fields, store: Store, id?: string) {
  const name = fields.text('name')
  const taken = store.facilities.some(
    (other) => other.id !== id && other.name.toLowerCase() === name.toLowerCase(),
  )
  if (taken) fields.reject('name', 'Another location already uses this name.')
  const values = {
    name,
    licenseNumber: fields.optional('licenseNumber'),
    licensedBeds: fields.number('licensedBeds', 1, 9999),
    address: fields.text('address', 500),
    timeZone: fields.text('timeZone'),
  }
  fields.check()

  return values
}

function roomView({ id, name, beds, active, createdAt }: Room): Room {
  return { id, name, beds, active, createdAt }
}

function shiftView(shift: Shift): Shift {
  const { id, name, startsAt, endsAt, endsNextDay, peopleNeeded, active, createdAt } = shift

  return { id, name, startsAt, endsAt, endsNextDay, peopleNeeded, active, createdAt }
}
