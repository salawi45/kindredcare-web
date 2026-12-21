import type { AccessClass, DocumentType } from '@/api/planned'

/** What a person chose to upload. */
export type ChosenFile = Pick<File, 'name' | 'type' | 'size'>

/** The file types the API takes (D-039). */
export const ACCEPTED_FILES = '.pdf,.jpg,.jpeg,.png,.docx'

export const FILE_HINT = 'A PDF, a photo (JPEG or PNG) or a Word file.'

/** Types of document under a heading. */
export interface TypeGroup {
  label: string
  types: DocumentType[]
}

/** The types for the files of one kind of record, grouped by who opens them. */
export function typesByClass(
  types: DocumentType[],
  usedFor: DocumentType['usedFor'],
  groups: { label: string; accessClass: AccessClass }[],
): TypeGroup[] {
  return groups.map(({ label, accessClass }) => ({
    label,
    types: types.filter((type) => type.usedFor === usedFor && type.accessClass === accessClass),
  }))
}
