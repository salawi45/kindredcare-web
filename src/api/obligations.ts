import type { ApiRequest } from '@/api/client'
import type {
  CompletionVoidReason,
  Dashboard,
  NewDocument,
  Obligation,
  ObligationSummary,
  StoredDocument,
} from '@/api/planned'

function entryPath(id: string): `/api/${string}` {
  return `/api/obligations/${encodeURIComponent(id)}`
}

/** What one person or one resident still has to do, and what was done lately. */
export function listObligationsOf(
  subject: { staffMemberId: string } | { residentId: string },
): ApiRequest<ObligationSummary[]> {
  return { method: 'GET', path: `/api/obligations?${new URLSearchParams({ ...subject })}` }
}

/** The entries of a month, with the older ones still open. For every house, or for one. */
export function listObligations(
  month: string,
  facilityId?: string,
): ApiRequest<ObligationSummary[]> {
  const query = new URLSearchParams({ month, ...(facilityId && { facilityId }) })

  return { method: 'GET', path: `/api/obligations?${query}` }
}

export function getObligation(id: string): ApiRequest<Obligation> {
  return { method: 'GET', path: entryPath(id) }
}

/** Adding a file never marks the entry done (D-047). */
export function addObligationDocument(
  id: string,
  document: NewDocument,
): ApiRequest<StoredDocument> {
  return { method: 'POST', path: `${entryPath(id)}/documents`, body: document }
}

/** Uses a logged inspection as proof, or stops using it. */
export function proveObligation(id: string, inspectionId: string | null): ApiRequest<Obligation> {
  return { method: 'PATCH', path: entryPath(id), body: { inspectionId } }
}

export function addObligationNote(id: string, body: string): ApiRequest<Obligation> {
  return { method: 'POST', path: `${entryPath(id)}/notes`, body: { body } }
}

export function voidObligationNote(id: string, noteId: string): ApiRequest<Obligation> {
  return {
    method: 'PATCH',
    path: `${entryPath(id)}/notes/${encodeURIComponent(noteId)}`,
    body: { voided: true },
  }
}

/** A person says it was done, and which day. */
export function completeObligation(id: string, doneOn: string): ApiRequest<Obligation> {
  return { method: 'POST', path: `${entryPath(id)}/completions`, body: { doneOn } }
}

/** Takes a done mark back. It is kept, with the reason, and the entry is open again. */
export function voidCompletion(
  id: string,
  completionId: string,
  voidReason: CompletionVoidReason,
): ApiRequest<Obligation> {
  return {
    method: 'PATCH',
    path: `${entryPath(id)}/completions/${encodeURIComponent(completionId)}`,
    body: { voided: true, voidReason },
  }
}

export function getDashboard(): ApiRequest<Dashboard> {
  return { method: 'GET', path: '/api/dashboard' }
}
