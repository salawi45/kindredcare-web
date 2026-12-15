import type { ApiRequest } from '@/api/client'
import type { components } from '@/api/schema'

export type Facility = components['schemas']['FacilityResponse']
export type NewFacility = components['schemas']['CreateFacilityRequest']
export type FacilityChanges = components['schemas']['UpdateFacilityRequest']

export function listFacilities(): ApiRequest<Facility[]> {
  return { method: 'GET', path: '/api/facilities' }
}

export function getFacility(id: string): ApiRequest<Facility> {
  return { method: 'GET', path: `/api/facilities/${encodeURIComponent(id)}` }
}

export function createFacility(facility: NewFacility): ApiRequest<Facility> {
  return { method: 'POST', path: '/api/facilities', body: facility }
}

/** A field left out stays as it is. An empty license number clears it. */
export function updateFacility(id: string, changes: FacilityChanges): ApiRequest<Facility> {
  return {
    method: 'PATCH',
    path: `/api/facilities/${encodeURIComponent(id)}`,
    body: changes,
  }
}
