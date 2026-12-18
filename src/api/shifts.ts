import type { ApiRequest } from '@/api/client'
import type { components } from '@/api/schema'

export type Shift = components['schemas']['FacilityShiftResponse']
export type NewShift = components['schemas']['CreateFacilityShiftRequest']
/** The hours of a shift never change (D-060), so a change can't carry them. */
export type ShiftChanges = Omit<
  components['schemas']['UpdateFacilityShiftRequest'],
  'startsAt' | 'endsAt'
>

function shiftsOf(facilityId: string): `/api/${string}` {
  return `/api/facilities/${encodeURIComponent(facilityId)}/shifts`
}

/** Every shift of a location, retired ones included, in the API's order. */
export function listShifts(facilityId: string): ApiRequest<Shift[]> {
  return { method: 'GET', path: shiftsOf(facilityId) }
}

export function createShift(facilityId: string, shift: NewShift): ApiRequest<Shift> {
  return { method: 'POST', path: shiftsOf(facilityId), body: shift }
}

/**
 * A field left out stays as it is. `active: false` retires the shift. The body is built
 * from the three fields by name, so no object passed in can slip hours into it.
 */
export function updateShift(
  facilityId: string,
  shiftId: string,
  { name, peopleNeeded, active }: ShiftChanges,
): ApiRequest<Shift> {
  return {
    method: 'PATCH',
    path: `${shiftsOf(facilityId)}/${encodeURIComponent(shiftId)}`,
    body: { name, peopleNeeded, active },
  }
}
