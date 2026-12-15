import { describe, expect, test, vi } from 'vitest'
import { newTemporaryPassword } from '@/features/users/temporaryPassword'

const FORMAT = /^[a-km-np-z2-9]{4}(-[a-km-np-z2-9]{4}){3}$/

describe('a temporary password', () => {
  test('has four groups of four characters that are hard to misread', () => {
    for (let i = 0; i < 500; i++) {
      expect(newTemporaryPassword()).toMatch(FORMAT)
    }
  })

  test('is never the same twice in a row', () => {
    const passwords = Array.from({ length: 500 }, newTemporaryPassword)
    expect(new Set(passwords).size).toBe(500)
  })

  test('uses each of the 32 characters equally, whatever the random bytes are', () => {
    let next = 0
    vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
      const bytes = array as unknown as Uint8Array
      bytes.forEach((_, index) => {
        bytes[index] = next++ % 256
      })
      return array
    })
    const counts = new Map<string, number>()
    // 16 passwords of 16 characters: every possible byte once.
    for (let i = 0; i < 16; i++) {
      for (const character of newTemporaryPassword().replaceAll('-', '')) {
        counts.set(character, (counts.get(character) ?? 0) + 1)
      }
    }

    expect(counts.size).toBe(32)
    expect(new Set(counts.values())).toEqual(new Set([8]))
  })

  test('does not use Math.random', () => {
    const random = vi.spyOn(Math, 'random')
    newTemporaryPassword()
    expect(random).not.toHaveBeenCalled()
  })
})
