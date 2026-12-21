import type { ApiRequest } from '@/api/client'
import type {
  License,
  LicenseSummary,
  NewDocument,
  NewLicense,
  StoredDocument,
} from '@/api/planned'

function licensesPath(facilityId: string): `/api/${string}` {
  return `/api/facilities/${encodeURIComponent(facilityId)}/licenses`
}

function licensePath(facilityId: string, id: string): `/api/${string}` {
  return `${licensesPath(facilityId)}/${encodeURIComponent(id)}`
}

/** The first to end comes first. */
export function listLicenses(facilityId: string): ApiRequest<LicenseSummary[]> {
  return { method: 'GET', path: licensesPath(facilityId) }
}

export function getLicense(facilityId: string, id: string): ApiRequest<License> {
  return { method: 'GET', path: licensePath(facilityId, id) }
}

export function createLicense(facilityId: string, license: NewLicense): ApiRequest<License> {
  return { method: 'POST', path: licensesPath(facilityId), body: license }
}

export function updateLicense(
  facilityId: string,
  id: string,
  change: NewLicense | { voided: true },
): ApiRequest<License> {
  return { method: 'PATCH', path: licensePath(facilityId, id), body: change }
}

export function addLicenseDocument(
  facilityId: string,
  id: string,
  document: NewDocument,
): ApiRequest<StoredDocument> {
  return { method: 'POST', path: `${licensePath(facilityId, id)}/documents`, body: document }
}
