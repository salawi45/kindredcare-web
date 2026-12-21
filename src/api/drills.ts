import type { ApiRequest } from '@/api/client'
import type {
  Drill,
  DrillSummary,
  NewDocument,
  NewDrill,
  ObligationSummary,
  StoredDocument,
} from '@/api/planned'

function drillPath(id: string): `/api/${string}` {
  return `/api/drills/${encodeURIComponent(id)}`
}

/** Latest first. */
export function listDrills(facilityId?: string): ApiRequest<DrillSummary[]> {
  const query = facilityId ? `?${new URLSearchParams({ facilityId })}` : ''

  return { method: 'GET', path: `/api/drills${query}` }
}

/** The entries of shifts that have no drill recorded for their period yet. */
export function listOwedDrills(facilityId?: string): ApiRequest<ObligationSummary[]> {
  const query = facilityId ? `?${new URLSearchParams({ facilityId })}` : ''

  return { method: 'GET', path: `/api/drills/owed${query}` }
}

export function getDrill(id: string): ApiRequest<Drill> {
  return { method: 'GET', path: drillPath(id) }
}

export function createDrill(drill: NewDrill): ApiRequest<Drill> {
  return { method: 'POST', path: '/api/drills', body: drill }
}

export function updateDrill(id: string, change: NewDrill | { voided: true }): ApiRequest<Drill> {
  return { method: 'PATCH', path: drillPath(id), body: change }
}

export function addDrillDocument(id: string, document: NewDocument): ApiRequest<StoredDocument> {
  return { method: 'POST', path: `${drillPath(id)}/documents`, body: document }
}
