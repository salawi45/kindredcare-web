import type { ApiRequest } from '@/api/client'
import type { HospitalStay, NewHospitalStay } from '@/api/planned'

function staysPath(residentId: string): `/api/${string}` {
  return `/api/residents/${encodeURIComponent(residentId)}/hospital-stays`
}

/** Latest first. */
export function listHospitalStays(residentId: string): ApiRequest<HospitalStay[]> {
  return { method: 'GET', path: staysPath(residentId) }
}

export function createHospitalStay(
  residentId: string,
  stay: NewHospitalStay,
): ApiRequest<HospitalStay[]> {
  return { method: 'POST', path: staysPath(residentId), body: stay }
}

export function updateHospitalStay(
  residentId: string,
  id: string,
  change: NewHospitalStay | { voided: true },
): ApiRequest<HospitalStay[]> {
  return {
    method: 'PATCH',
    path: `${staysPath(residentId)}/${encodeURIComponent(id)}`,
    body: change,
  }
}
