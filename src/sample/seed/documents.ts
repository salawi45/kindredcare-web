import { addDays, type Day } from '@/lib/days'
import { idOf, pick } from '@/sample/ids'
import { ADMIN } from '@/sample/seed/accounts'
import { documentTypeId } from '@/sample/seed/houses'
import type { Store } from '@/sample/store'

/** A file that was added earlier. It has a name and a size, and no content. */
export function addSampleDocument(store: Store, owner: string, type: string, day: Day): void {
  const image = pick(4, owner, type) === 0
  const name = type.toLowerCase().replace(/[^a-z]+/g, '-')
  store.documents.push({
    id: idOf('document', owner, type, day),
    typeId: documentTypeId(type),
    originalName: `${name}.${image ? 'jpg' : 'pdf'}`,
    mediaType: image ? 'image/jpeg' : 'application/pdf',
    size: 60_000 + pick(1_400_000, owner, type, day),
    documentDate: day,
    uploadedAt: `${addDays(day, pick(2, owner, type))}T15:20:00Z`,
    uploadedById: ADMIN,
    owner,
    voided: false,
  })
}
