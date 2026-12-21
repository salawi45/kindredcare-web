import type { ApiRequest } from '@/api/client'
import type { NewResidentContact, ResidentContact } from '@/api/planned'

function contactsOf(residentId: string): `/api/${string}` {
  return `/api/residents/${encodeURIComponent(residentId)}/contacts`
}

/** In the order they are called, then by name. */
export function listContacts(residentId: string): ApiRequest<ResidentContact[]> {
  return { method: 'GET', path: contactsOf(residentId) }
}

export function createContact(
  residentId: string,
  contact: NewResidentContact,
): ApiRequest<ResidentContact> {
  return { method: 'POST', path: contactsOf(residentId), body: contact }
}

export function updateContact(
  residentId: string,
  contactId: string,
  changes: Partial<NewResidentContact>,
): ApiRequest<ResidentContact> {
  return {
    method: 'PATCH',
    path: `${contactsOf(residentId)}/${encodeURIComponent(contactId)}`,
    body: changes,
  }
}
