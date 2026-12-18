import type { ApiRequest } from '@/api/client'
import type { components } from '@/api/schema'

export type Room = components['schemas']['RoomResponse']
export type NewRoom = components['schemas']['CreateRoomRequest']
export type RoomChanges = components['schemas']['UpdateRoomRequest']

function roomsOf(facilityId: string): `/api/${string}` {
  return `/api/facilities/${encodeURIComponent(facilityId)}/rooms`
}

/** Every room of a location, retired ones included, in the API's order. */
export function listRooms(facilityId: string): ApiRequest<Room[]> {
  return { method: 'GET', path: roomsOf(facilityId) }
}

export function createRoom(facilityId: string, room: NewRoom): ApiRequest<Room> {
  return { method: 'POST', path: roomsOf(facilityId), body: room }
}

/** A field left out stays as it is. `active: false` retires the room. */
export function updateRoom(
  facilityId: string,
  roomId: string,
  changes: RoomChanges,
): ApiRequest<Room> {
  return {
    method: 'PATCH',
    path: `${roomsOf(facilityId)}/${encodeURIComponent(roomId)}`,
    body: changes,
  }
}
