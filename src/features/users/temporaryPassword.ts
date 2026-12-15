/**
 * 32 characters: no l or o, 0 or 1, which are easily misread. Each random byte picks one by
 * its remainder, and 256 is a multiple of 32, so none is more likely than another.
 */
const CHARACTERS = 'abcdefghijkmnpqrstuvwxyz23456789'
const GROUPS = 4
const GROUP_LENGTH = 4

/** A new temporary password, such as k7mq-x2hd-9rfa-w4te (D-044). */
export function newTemporaryPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(GROUPS * GROUP_LENGTH))
  const characters = Array.from(bytes, (byte) => CHARACTERS[byte % CHARACTERS.length])

  return Array.from({ length: GROUPS }, (_, group) =>
    characters.slice(group * GROUP_LENGTH, (group + 1) * GROUP_LENGTH).join(''),
  ).join('-')
}
