import type { ApiRequest } from '@/api/client'
import type {
  Assessment,
  AssessmentSummary,
  NewAssessment,
  NewDocument,
  StoredDocument,
} from '@/api/planned'

function assessmentsPath(residentId: string): `/api/${string}` {
  return `/api/residents/${encodeURIComponent(residentId)}/assessments`
}

function assessmentPath(residentId: string, id: string): `/api/${string}` {
  return `${assessmentsPath(residentId)}/${encodeURIComponent(id)}`
}

/** Latest first. */
export function listAssessments(residentId: string): ApiRequest<AssessmentSummary[]> {
  return { method: 'GET', path: assessmentsPath(residentId) }
}

export function getAssessment(residentId: string, id: string): ApiRequest<Assessment> {
  return { method: 'GET', path: assessmentPath(residentId, id) }
}

export function createAssessment(
  residentId: string,
  assessment: NewAssessment,
): ApiRequest<Assessment> {
  return { method: 'POST', path: assessmentsPath(residentId), body: assessment }
}

export function updateAssessment(
  residentId: string,
  id: string,
  change: NewAssessment | { voided: true },
): ApiRequest<Assessment> {
  return { method: 'PATCH', path: assessmentPath(residentId, id), body: change }
}

export function addAssessmentDocument(
  residentId: string,
  id: string,
  document: NewDocument,
): ApiRequest<StoredDocument> {
  return { method: 'POST', path: `${assessmentPath(residentId, id)}/documents`, body: document }
}
