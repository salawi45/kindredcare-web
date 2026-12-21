import type { NewDocument } from '@/api/planned'
import type { User } from '@/api/users'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { sampleDocumentPicture } from '@/sample/picture'
import { created, found, invalid, notFound, Reply, type Routes } from '@/sample/server'
import type { DocumentRow, Store } from '@/sample/store'
import { byId, documentsOf, documentView, isRestricted, today } from '@/sample/views'

const ACCEPTED = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]
const MAX_SIZE = 20 * 1024 * 1024

/** Reads the description of an upload. The bytes are never asked for. */
export function readDocument(
  store: Store,
  body: Record<string, unknown>,
  field = 'file',
): NewDocument {
  const fields = new Fields(body)
  const type = store.documentTypes.find(({ id }) => id === body.documentTypeId)
  if (!type) fields.reject('documentTypeId', 'Choose what the file is.')
  const documentDate = fields.optionalDay('documentDate')
  if (documentDate && documentDate > today()) {
    fields.reject('documentDate', 'The date on the paper cannot be after today.')
  }
  fields.check()

  const { originalName, mediaType, size } = body
  if (typeof originalName !== 'string' || typeof size !== 'number') {
    throw invalid([field, 'Choose a file.'])
  }
  if (!ACCEPTED.includes(String(mediaType))) {
    throw invalid([field, 'This kind of file is not accepted. Choose a PDF, JPEG, PNG or Word file.'])
  }
  if (size > MAX_SIZE) throw invalid([field, 'The file is too large. It can be up to 20 MB.'])

  return {
    documentTypeId: type!.id,
    originalName,
    mediaType: String(mediaType),
    size,
    documentDate,
  }
}

export function storeDocument(
  store: Store,
  owner: string,
  document: NewDocument,
  account: User,
): DocumentRow {
  const { documentTypeId, ...rest } = document
  const row: DocumentRow = {
    id: newId(),
    typeId: documentTypeId,
    ...rest,
    uploadedAt: new Date().toISOString(),
    uploadedById: account.id,
    owner,
    voided: false,
  }
  store.documents.push(row)

  return row
}

export function documentRoutes(store: Store): Routes {
  /** A file someone may not open is answered like one that doesn't exist. */
  function readable(id: string, isAdministrator: boolean): DocumentRow {
    const row = found(store.documents.find((document) => document.id === id && !document.voided))
    if (!isAdministrator && isRestricted(byId(store.documentTypes, row.typeId))) throw notFound()

    return row
  }

  /** The files of residents and of staff members are added and listed the same way. */
  function ownerRoutes(path: string, owner: string, rows: () => { id: string }[]): Routes {
    return {
      [`GET ${path}/:id/documents`]: ({ params, isAdministrator }) => {
        byId(rows(), params.id)

        return documentsOf(store, `${owner}:${params.id}`, isAdministrator)
      },
      [`POST ${path}/:id/documents`]: ({ params, body, account, isAdministrator }) => {
        byId(rows(), params.id)
        const document = readDocument(store, body)
        if (!isAdministrator && isRestricted(byId(store.documentTypes, document.documentTypeId))) {
          throw invalid(['documentTypeId', 'Choose what the file is.'])
        }

        return created(
          documentView(store, storeDocument(store, `${owner}:${params.id}`, document, account)),
        )
      },
    }
  }

  return {
    ...ownerRoutes('/api/residents', 'resident', () => store.residents),
    ...ownerRoutes('/api/staff-members', 'staff', () => store.staff),
    'GET /api/document-types': ({ isAdministrator }) =>
      store.documentTypes.filter((type) => isAdministrator || !isRestricted(type)),
    'GET /api/documents/:id': ({ params, isAdministrator }) =>
      documentView(store, readable(params.id, isAdministrator)),
    'GET /api/documents/:id/content': ({ params, isAdministrator }) => {
      readable(params.id, isAdministrator)

      return new Reply(200, sampleDocumentPicture())
    },
    'PATCH /api/documents/:id': ({ params, body, isAdministrator }) => {
      const row = readable(params.id, isAdministrator)
      if (body.voided === true) row.voided = true
    },
  }
}
