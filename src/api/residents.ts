import type { ApiRequest } from '@/api/client'
import type { components } from '@/api/schema'

export type Resident = components['schemas']['ResidentResponse']
export type ResidentSummary = components['schemas']['ResidentSummaryResponse']
export type NewResident = components['schemas']['CreateResidentRequest']
export type ResidentChanges = components['schemas']['UpdateResidentRequest']
export type Stay = components['schemas']['StayResponse']
export type NewStay = components['schemas']['CreateStayRequest']
export type StayChanges = Omit<components['schemas']['UpdateStayRequest'], 'facilityId'>

function residentPath(id: string): `/api/${string}` {
  return `/api/residents/${encodeURIComponent(id)}`
}

/** Everyone, past residents included, by last name. */
export function listResidents(): ApiRequest<ResidentSummary[]> {
  return { method: 'GET', path: '/api/residents' }
}

export function getResident(id: string): ApiRequest<Resident> {
  return { method: 'GET', path: residentPath(id) }
}

export function createResident(resident: NewResident): ApiRequest<Resident> {
  return { method: 'POST', path: '/api/residents', body: resident }
}

export function updateResident(id: string, changes: ResidentChanges): ApiRequest<Resident> {
  return { method: 'PATCH', path: residentPath(id), body: changes }
}

export function createStay(residentId: string, stay: NewStay): ApiRequest<Resident> {
  return { method: 'POST', path: `${residentPath(residentId)}/stays`, body: stay }
}

/** Ends, reopens, corrects or voids a stay. An empty `endedOn` reopens it. */
export function updateStay(
  residentId: string,
  stayId: string,
  changes: StayChanges,
): ApiRequest<Resident> {
  return {
    method: 'PATCH',
    path: `${residentPath(residentId)}/stays/${encodeURIComponent(stayId)}`,
    body: changes,
  }
}
