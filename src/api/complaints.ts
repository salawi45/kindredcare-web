import type { ApiRequest } from '@/api/client'
import type {
  Complaint,
  ComplaintStepName,
  ComplaintSummary,
  NewComplaint,
  NewDocument,
  StoredDocument,
} from '@/api/planned'

function complaintPath(id: string): `/api/${string}` {
  return `/api/complaints/${encodeURIComponent(id)}`
}

/** Latest first. */
export function listComplaints(facilityId?: string): ApiRequest<ComplaintSummary[]> {
  const query = facilityId ? `?${new URLSearchParams({ facilityId })}` : ''

  return { method: 'GET', path: `/api/complaints${query}` }
}

export function getComplaint(id: string): ApiRequest<Complaint> {
  return { method: 'GET', path: complaintPath(id) }
}

export function createComplaint(complaint: NewComplaint): ApiRequest<Complaint> {
  return { method: 'POST', path: '/api/complaints', body: complaint }
}

export function updateComplaint(
  id: string,
  change: NewComplaint | { voided: true },
): ApiRequest<Complaint> {
  return { method: 'PATCH', path: complaintPath(id), body: change }
}

/** The day a step was done. null opens it again. */
export function setComplaintStep(
  id: string,
  step: ComplaintStepName,
  doneOn: string | null,
): ApiRequest<Complaint> {
  return { method: 'PATCH', path: `${complaintPath(id)}/steps/${step}`, body: { doneOn } }
}

export function addComplaintDocument(
  id: string,
  document: NewDocument,
): ApiRequest<StoredDocument> {
  return { method: 'POST', path: `${complaintPath(id)}/documents`, body: document }
}
