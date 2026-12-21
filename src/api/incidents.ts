import type { ApiRequest } from '@/api/client'
import type {
  Incident,
  IncidentRecipient,
  IncidentSummary,
  NewDocument,
  NewIncident,
  StoredDocument,
} from '@/api/planned'

function incidentPath(id: string): `/api/${string}` {
  return `/api/incidents/${encodeURIComponent(id)}`
}

/** Latest first. */
export function listIncidents(facilityId?: string): ApiRequest<IncidentSummary[]> {
  const query = facilityId ? `?${new URLSearchParams({ facilityId })}` : ''

  return { method: 'GET', path: `/api/incidents${query}` }
}

export function getIncident(id: string): ApiRequest<Incident> {
  return { method: 'GET', path: incidentPath(id) }
}

export function createIncident(incident: NewIncident): ApiRequest<Incident> {
  return { method: 'POST', path: '/api/incidents', body: incident }
}

export function updateIncident(
  id: string,
  change: NewIncident | { voided: true },
): ApiRequest<Incident> {
  return { method: 'PATCH', path: incidentPath(id), body: change }
}

export function addIncidentDocument(
  id: string,
  document: NewDocument,
): ApiRequest<StoredDocument> {
  return { method: 'POST', path: `${incidentPath(id)}/documents`, body: document }
}

/** Records that someone was told. The app tells nobody itself. */
export function addIncidentNotice(
  id: string,
  notice: { recipient: IncidentRecipient; toldAt: string },
): ApiRequest<Incident> {
  return { method: 'POST', path: `${incidentPath(id)}/notices`, body: notice }
}

export function voidIncidentNotice(id: string, noticeId: string): ApiRequest<Incident> {
  return {
    method: 'PATCH',
    path: `${incidentPath(id)}/notices/${encodeURIComponent(noticeId)}`,
    body: { voided: true },
  }
}
