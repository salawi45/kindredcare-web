import type { ApiRequest } from '@/api/client'
import type { HouseNote, NewResidentNote, ResidentNote } from '@/api/planned'

function notesOf(residentId: string): `/api/${string}` {
  return `/api/residents/${encodeURIComponent(residentId)}/notes`
}

/** Latest day first. Voided ones are left out. */
export function listNotes(residentId: string): ApiRequest<ResidentNote[]> {
  return { method: 'GET', path: notesOf(residentId) }
}

/** The note goes to the open stay. */
export function createNote(residentId: string, note: NewResidentNote): ApiRequest<ResidentNote> {
  return { method: 'POST', path: notesOf(residentId), body: note }
}

/** A note is never edited (D-063): a wrong one is voided and written again. */
export function voidNote(residentId: string, noteId: string): ApiRequest<ResidentNote[]> {
  return {
    method: 'PATCH',
    path: `${notesOf(residentId)}/${encodeURIComponent(noteId)}`,
    body: { voided: true },
  }
}

/** Every resident's notes about one day, at one location. */
export function listHouseNotes(facilityId: string, day: string): ApiRequest<HouseNote[]> {
  const query = new URLSearchParams({ day })

  return {
    method: 'GET',
    path: `/api/facilities/${encodeURIComponent(facilityId)}/notes?${query}`,
  }
}
