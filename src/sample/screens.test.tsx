import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { NOTE_RULE } from '@/features/residents/words'
import { isRestricted } from '@/sample/views'
import { addressOf, ROUTES } from '@/test/addresses'
import { openApp } from '@/test/app'
import { startSample } from '@/test/sample'

const FORBIDDEN = /complian(t|ce rate)|qualified|diagnos|TODO|coming soon|\bD-\d{3}\b|undefined|\bNaN\b/i

// jsdom has no object URLs, which the page of a file shows its picture with.
function stubObjectUrls() {
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:sample', revokeObjectURL: () => undefined }),
  )
}

/** Everything a person can read, the names of buttons without text included. */
function wordsOnPage(): string {
  const labels = [...document.querySelectorAll('[aria-label], [placeholder], option')].map(
    (element) =>
      `${element.getAttribute('aria-label') ?? ''} ${element.getAttribute('placeholder') ?? ''}`,
  )

  return [document.body.textContent, ...labels].join(' ').replaceAll(NOTE_RULE, '')
}

describe.each(['administrator', 'agent'] as const)('as an %s', (role) => {
  test.each(ROUTES.map((route) => [route.path, route] as const))(
    '%s opens',
    async (_, route) => {
      stubObjectUrls()
      const { store, answers } = startSample(role)
      openApp(addressOf(route, store))
      const heading = await screen.findByRole('heading', { level: 1 })
      await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())

      expect(within(screen.getByRole('banner')).getByText('Sample data')).toBeVisible()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
      if (role === 'agent' && route.administratorsOnly) {
        expect(heading).toHaveTextContent('No access')
      } else {
        expect(heading).not.toHaveTextContent(/No access|not found/i)
      }
      expect(wordsOnPage()).not.toMatch(FORBIDDEN)

      // The name of a person is never in the title of the tab or in the address.
      const people = [...store.residents, ...store.staff].map(({ lastName }) => lastName)
      for (const name of people.filter((lastName) => lastName !== 'Sample')) {
        expect(document.title).not.toContain(name)
        expect(window.location.href).not.toContain(name)
      }

      if (role === 'agent') {
        const seen = answers.map(({ text }) => text).join() + wordsOnPage()
        for (const { id, typeId } of store.documents) {
          const type = store.documentTypes.find((item) => item.id === typeId)
          if (type && isRestricted(type)) expect(seen).not.toContain(id)
        }
        for (const { id } of store.warnings) expect(seen).not.toContain(id)
        for (const { body } of store.finalNotes.values()) expect(seen).not.toContain(body)
      }
    },
  )
})

test('opens signed in, with the tag, and starts again after signing out', async () => {
  startSample()
  const user = openApp()
  await screen.findByRole('heading', { level: 1, name: 'Home' })
  await user.click(screen.getByRole('button', { name: 'Sign out' }))
  await user.type(await screen.findByLabelText('Email'), 'agent@example.test')
  await user.type(screen.getByLabelText('Password'), 'any')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))

  expect(await screen.findByRole('button', { name: /agent@example\.test \(Agent\)/ })).toBeVisible()
  expect(within(screen.getByRole('banner')).getByText('Sample data')).toBeVisible()
})
