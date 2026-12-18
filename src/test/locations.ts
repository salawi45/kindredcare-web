import type { Account } from '@/api/authentication'
import type { Facility } from '@/api/facilities'
import type { Room } from '@/api/rooms'
import type { Shift } from '@/api/shifts'
import { fakeApi, json, noContent } from '@/test/fakeApi'
import { admin } from '@/test/people'

/** Synthetic locations. */
export const house1: Facility = {
  id: '00000000-0000-4000-8000-0000000000a1',
  name: 'Synthetic House 1',
  licenseNumber: 'SYN-0001',
  licensedBeds: 8,
  address: '1 Synthetic Lane\nExampletown',
  timeZone: 'America/New_York',
  active: true,
  createdAt: '2026-12-11T09:30:00Z',
}
export const house2: Facility = {
  ...house1,
  id: '00000000-0000-4000-8000-0000000000a2',
  name: 'Synthetic House 2',
  licenseNumber: null,
  licensedBeds: 1,
  active: false,
}
export const ONE = `/api/facilities/${house1.id}`
export const PAGE = `/locations/${house1.id}`

/** The rooms of house 1, in the API's order: by name, retired ones among them. */
export const room1: Room = {
  id: '00000000-0000-4000-8000-0000000000c1',
  name: 'Room 1',
  beds: 1,
  active: true,
  createdAt: '2026-12-17T09:30:00Z',
}
export const room2: Room = {
  ...room1,
  id: '00000000-0000-4000-8000-0000000000c2',
  name: 'Room 2',
  beds: 2,
  active: false,
}
export const room3: Room = {
  ...room1,
  id: '00000000-0000-4000-8000-0000000000c3',
  name: 'Room 3',
  beds: 2,
}
export const room10: Room = { ...room1, id: '00000000-0000-4000-8000-0000000000c4', name: 'Room 10' }
export const rooms = [room1, room2, room3, room10]

/** The shifts of house 1, in the API's order: by start, retired ones among them. */
export const day: Shift = {
  id: '00000000-0000-4000-8000-0000000000d1',
  name: 'Day',
  startsAt: '07:00',
  endsAt: '19:00',
  endsNextDay: false,
  peopleNeeded: 2,
  active: true,
  createdAt: '2026-12-17T09:30:00Z',
}
export const mid: Shift = {
  ...day,
  id: '00000000-0000-4000-8000-0000000000d2',
  name: 'Mid',
  startsAt: '10:00',
  endsAt: '20:00',
  peopleNeeded: 1,
  active: false,
}
export const night: Shift = {
  ...day,
  id: '00000000-0000-4000-8000-0000000000d3',
  name: 'Night',
  startsAt: '19:00',
  endsAt: '07:00',
  endsNextDay: true,
}
export const shifts = [day, mid, night]

/** House 1 has the rooms and shifts above, house 2 none. */
export function locationsApi(account: Account = admin) {
  const house2Path = `/api/facilities/${house2.id}`

  return fakeApi({
    'GET /api/me': () => json(200, account),
    'POST /api/logout': noContent,
    'GET /api/facilities': () => json(200, [house1, house2]),
    [`GET ${ONE}`]: () => json(200, house1),
    [`GET ${ONE}/rooms`]: () => json(200, rooms),
    [`GET ${ONE}/shifts`]: () => json(200, shifts),
    [`GET ${house2Path}`]: () => json(200, house2),
    [`GET ${house2Path}/rooms`]: () => json(200, []),
    [`GET ${house2Path}/shifts`]: () => json(200, []),
  })
}

type Api = ReturnType<typeof fakeApi>

/**
 * Makes the fake API keep one list of a location: what is added or changed shows in the
 * list afterwards, as it would with the real one. Returns the list as it stands.
 */
export function keepList<Item extends { id: string; active: boolean }>(
  api: Api,
  path: string,
  initial: Item[],
  add: (body: Record<string, unknown>) => Item,
) {
  let items = [...initial]
  // The fake fetch records a request before it asks for the reply.
  const body = () => (api.sent.at(-1)?.body ?? {}) as Record<string, unknown>

  function changeable(id: string) {
    api.on(`PATCH ${path}/${id}`, () => {
      const changes = body()
      items = items.map((item) => (item.id === id ? { ...item, ...changes } : item))
      return json(200, items.find((item) => item.id === id))
    })
  }

  api.on(`GET ${path}`, () => json(200, items))
  api.on(`POST ${path}`, () => {
    const item = add(body())
    items = [...items, item]
    changeable(item.id)
    return json(201, item)
  })
  initial.forEach(({ id }) => changeable(id))

  return () => items
}
