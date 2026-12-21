import type { ApiRequest } from '@/api/client'
import type { NewRequirement, Requirement } from '@/api/planned'

/** The compliance items: what is asked, of whom and how often. Retired ones too. */
export function listRequirements(): ApiRequest<Requirement[]> {
  return { method: 'GET', path: '/api/requirements' }
}

export function getRequirement(id: string): ApiRequest<Requirement> {
  return { method: 'GET', path: `/api/requirements/${encodeURIComponent(id)}` }
}

export function createRequirement(requirement: NewRequirement): ApiRequest<Requirement> {
  return { method: 'POST', path: '/api/requirements', body: requirement }
}

/** What was already done under the item stays as it was. */
export function updateRequirement(
  id: string,
  change: NewRequirement | { active: boolean },
): ApiRequest<Requirement> {
  return { method: 'PATCH', path: `/api/requirements/${encodeURIComponent(id)}`, body: change }
}
