let added = 0

/** The id of an invented record, always the same for the same words. */
export function idOf(...words: (string | number)[]): string {
  const text = words.join('|')
  const hex = [1, 2, 3, 4].map((seed) => hash(text, seed)).join('')

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`
}

/** The id of something added while the app runs. */
export function newId(): string {
  added += 1

  return idOf('added', added)
}

/** The same small number for the same words: varies invented data without any chance in it. */
export function pick(below: number, ...words: (string | number)[]): number {
  return parseInt(hash(words.join('|'), 5), 16) % below
}

function hash(text: string, seed: number): string {
  let value = 0x811c9dc5 ^ (seed * 0x9e3779b1)
  for (let index = 0; index < text.length; index++) {
    value = Math.imul(value ^ text.charCodeAt(index), 0x01000193)
  }
  value ^= value >>> 15
  value = Math.imul(value, 0x85ebca6b)
  value ^= value >>> 13

  return (value >>> 0).toString(16).padStart(8, '0')
}
