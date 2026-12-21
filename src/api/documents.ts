import type { ApiRequest } from '@/api/client'
import type { DocumentType, NewDocument, StoredDocument } from '@/api/planned'
import type { ChosenFile } from '@/lib/files'

/** The records a file can hang on, as they are named in an address. */
export type DocumentOwner = 'residents' | 'staff-members'

function documentsOf(owner: DocumentOwner, id: string): `/api/${string}` {
  return `/api/${owner}/${encodeURIComponent(id)}/documents`
}

/** The types this person may add and open. */
export function listDocumentTypes(): ApiRequest<DocumentType[]> {
  return { method: 'GET', path: '/api/document-types' }
}

/** Latest first. Leaves out what this person may not open, without saying so. */
export function listDocuments(owner: DocumentOwner, id: string): ApiRequest<StoredDocument[]> {
  return { method: 'GET', path: documentsOf(owner, id) }
}

export function addDocument(
  owner: DocumentOwner,
  id: string,
  document: NewDocument,
): ApiRequest<StoredDocument> {
  return { method: 'POST', path: documentsOf(owner, id), body: document }
}

export function getDocument(id: string): ApiRequest<StoredDocument> {
  return { method: 'GET', path: `/api/documents/${encodeURIComponent(id)}` }
}

/** The file itself. Every opening is recorded, so it is asked for only to be shown. */
export function getDocumentContent(id: string): ApiRequest<Blob> {
  return {
    method: 'GET',
    path: `/api/documents/${encodeURIComponent(id)}/content`,
    as: 'file',
  }
}

/** Takes a file added by mistake off every list. It is kept, never deleted. */
export function voidDocument(id: string, voidReason: string): ApiRequest<void> {
  return {
    method: 'PATCH',
    path: `/api/documents/${encodeURIComponent(id)}`,
    body: { voided: true, voidReason },
  }
}

/** Describes a chosen file for the API. */
export function describeFile(
  file: ChosenFile,
  documentTypeId: string,
  documentDate = '',
): NewDocument {
  return {
    documentTypeId,
    originalName: file.name,
    mediaType: file.type,
    size: file.size,
    documentDate: documentDate || null,
  }
}
