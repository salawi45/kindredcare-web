import type { ApiRequest } from '@/api/client'
import type { NewRoomAssignment, Occupancy, RoomAssignment } from '@/api/planned'

/** Who has which bed on a day, for every active location or for one. */
export function getOccupancy(on: string, facilityId?: string): ApiRequest<Occupancy[]> {
  const query = new URLSearchParams({ on, ...(facilityId && { facilityId }) })

  return { method: 'GET', path: `/api/occupancy?${query}` }
}

/** Every room a resident has or had, the latest first. */
export function listRoomAssignments(residentId: string): ApiRequest<RoomAssignment[]> {
  return { method: 'GET', path: `/api/residents/${encodeURIComponent(residentId)}/rooms` }
}

/** Gives a room and a bed from a day on. The room they had until then ends that day. */
export function assignRoom(
  residentId: string,
  stayId: string,
  room: NewRoomAssignment,
): ApiRequest<RoomAssignment[]> {
  return {
    method: 'POST',
    path: `/api/residents/${encodeURIComponent(residentId)}/stays/${encodeURIComponent(stayId)}/rooms`,
    body: room,
  }
}
