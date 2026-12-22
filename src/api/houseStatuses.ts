import type { ApiRequest } from '@/api/client'
import type {
  HouseClosure,
  HouseStatuses,
  HouseStatusRecord,
  NewDocument,
  NewHouseStatus,
  StoredDocument,
} from '@/api/planned'

function statusesPath(facilityId: string): `/api/${string}` {
  return `/api/facilities/${encodeURIComponent(facilityId)}/statuses`
}

function statusPath(facilityId: string, id: string): `/api/${string}` {
  return `${statusesPath(facilityId)}/${encodeURIComponent(id)}`
}

/** The locations closed today, for good or for a while. An open one isn't listed. */
export function listClosures(): ApiRequest<HouseClosure[]> {
  return { method: 'GET', path: '/api/facility-closures' }
}

export function listHouseStatuses(facilityId: string): ApiRequest<HouseStatuses> {
  return { method: 'GET', path: statusesPath(facilityId) }
}

export function getHouseStatus(facilityId: string, id: string): ApiRequest<HouseStatusRecord> {
  return { method: 'GET', path: statusPath(facilityId, id) }
}

export function createHouseStatus(
  facilityId: string,
  status: NewHouseStatus,
): ApiRequest<HouseStatusRecord> {
  return { method: 'POST', path: statusesPath(facilityId), body: status }
}

/** Takes away one entered by mistake. */
export function voidHouseStatus(facilityId: string, id: string): ApiRequest<HouseStatusRecord> {
  return { method: 'PATCH', path: statusPath(facilityId, id), body: { voided: true } }
}

export function addHouseStatusDocument(
  facilityId: string,
  id: string,
  document: NewDocument,
): ApiRequest<StoredDocument> {
  return { method: 'POST', path: `${statusPath(facilityId, id)}/documents`, body: document }
}
