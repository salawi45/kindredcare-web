import type { ApiRequest } from '@/api/client'
import type { ObligationSummary } from '@/api/planned'

/** What one person or one resident still has to do, and what was done lately. */
export function listObligationsOf(
  subject: { staffMemberId: string } | { residentId: string },
): ApiRequest<ObligationSummary[]> {
  return { method: 'GET', path: `/api/obligations?${new URLSearchParams({ ...subject })}` }
}
