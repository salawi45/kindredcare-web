import type { ApiRequest } from '@/api/client'
import type {
  Inspection,
  InspectionSummary,
  NewDocument,
  NewInspection,
  StoredDocument,
} from '@/api/planned'

function inspectionPath(id: string): `/api/${string}` {
  return `/api/inspections/${encodeURIComponent(id)}`
}

/** Latest first. */
export function listInspections(facilityId?: string): ApiRequest<InspectionSummary[]> {
  const query = facilityId ? `?${new URLSearchParams({ facilityId })}` : ''

  return { method: 'GET', path: `/api/inspections${query}` }
}

export function getInspection(id: string): ApiRequest<Inspection> {
  return { method: 'GET', path: inspectionPath(id) }
}

/** Logging a visit never marks an entry done. */
export function createInspection(inspection: NewInspection): ApiRequest<Inspection> {
  return { method: 'POST', path: '/api/inspections', body: inspection }
}

export function updateInspection(
  id: string,
  change: NewInspection | { voided: true },
): ApiRequest<Inspection> {
  return { method: 'PATCH', path: inspectionPath(id), body: change }
}

export function addInspectionDocument(
  id: string,
  document: NewDocument,
): ApiRequest<StoredDocument> {
  return { method: 'POST', path: `${inspectionPath(id)}/documents`, body: document }
}
