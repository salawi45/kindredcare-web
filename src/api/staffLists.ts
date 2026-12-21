import type { ApiRequest } from '@/api/client'
import type { components } from '@/api/schema'

export type Position = components['schemas']['PositionResponse']
export type CertificationType = components['schemas']['CertificationTypeResponse']

/** The two lists have the same shape and the same rules: rename, deactivate, reactivate. */
export type StaffList = 'positions' | 'certification-types'
export type ListEntry = Position | CertificationType

/** Active and inactive ones, by name. */
export function listEntries(list: StaffList): ApiRequest<ListEntry[]> {
  return { method: 'GET', path: `/api/${list}` }
}

export function createEntry(list: StaffList, name: string): ApiRequest<ListEntry> {
  return { method: 'POST', path: `/api/${list}`, body: { name } }
}

export function updateEntry(
  list: StaffList,
  id: string,
  changes: { name?: string; active?: boolean },
): ApiRequest<ListEntry> {
  return { method: 'PATCH', path: `/api/${list}/${encodeURIComponent(id)}`, body: changes }
}
