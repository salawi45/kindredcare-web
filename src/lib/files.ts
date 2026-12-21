/** What a person chose to upload. */
export type ChosenFile = Pick<File, 'name' | 'type' | 'size'>

/** The file types the API takes (D-039). */
export const ACCEPTED_FILES = '.pdf,.jpg,.jpeg,.png,.docx'

export const FILE_HINT = 'A PDF, a photo (JPEG or PNG) or a Word file.'
