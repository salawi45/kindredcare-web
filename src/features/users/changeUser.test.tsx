import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import type { User } from '@/api/users'
import { openApp, pass, settle, tabTo } from '@/test/app'
import { json, lateAnswer, noConnection, noContent, violations } from '@/test/fakeApi'
import { cara, dana, omar, self, usersApi } from '@/test/users'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const button = (name: string) => screen.getByRole('button', { name })
const detail = (label: string) => screen.getByText(label).nextElementSibling
const ACTIONS = /make|reset|activate/i

async function openUser(person: User) {
  const api = usersApi()
  const user = openApp(`/users/${person.id}`)
  await heading(person.email)
  const PATCH = `PATCH /api/users/${person.id}`
  const RESET = `POST /api/users/${person.id}/password`
  return {
    api,
    user,
    PATCH,
    RESET,
    changes: () => api.to(PATCH).map(({ body }) => body),
    resets: () =>
      api.to(RESET).map(({ body }) => body as { temporaryPassword: string }),
    /** Opens the question of an action and returns it. */
    ask: async (action: string) => {
      await user.click(button(action))
      return screen.findByRole('alertdialog')
    },
  }
}

const press = (dialog: HTMLElement, name: string) => within(dialog).getByRole('button', { name })
const closed = () =>
  waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())

describe('each action asks first, sends only what it changes, and shows the answer', () => {
  test.each([
    {
      person: cara,
      action: 'Make admin',
      question: 'Make cara@example.test an admin?',
      consequence:
        'They will be able to manage users, locations and staff records. They will have to sign in again.',
      changes: { role: 'administrator' },
      shows: ['Role', 'Admin'],
      next: 'Make agent',
      says: 'cara@example.test is now an admin, active.',
    },
    {
      person: omar,
      action: 'Make agent',
      question: 'Make omar@example.test an agent?',
      consequence:
        'They will no longer manage users, locations or staff records. They will have to sign in again.',
      changes: { role: 'agent' },
      shows: ['Role', 'Agent'],
      next: 'Make admin',
      says: 'omar@example.test is now an agent, active.',
    },
    {
      person: cara,
      action: 'Deactivate',
      question: 'Deactivate cara@example.test?',
      consequence: "They are signed out and can't sign in. The account is kept.",
      changes: { active: false },
      shows: ['Status', 'Inactive'],
      next: 'Reactivate',
      says: 'cara@example.test is now an agent, inactive.',
    },
    {
      person: dana,
      action: 'Reactivate',
      question: 'Reactivate dana@example.test?',
      consequence: 'They can sign in again.',
      changes: { active: true },
      shows: ['Status', 'Active'],
      next: 'Deactivate',
      says: 'dana@example.test is now an agent, active.',
    },
  ] as const)('$action', async ({ person, action, question, consequence, ...expected }) => {
    const { api, PATCH, user, ask, changes } = await openUser(person)
    const answer = lateAnswer()
    api.on(PATCH, answer.reply)

    let dialog = await ask(action)
    expect(dialog).toHaveAccessibleName(question)
    expect(dialog).toHaveAccessibleDescription(consequence)
    await user.click(press(dialog, 'Cancel'))
    await closed()
    expect(button(action)).toHaveFocus()
    expect(changes()).toEqual([])

    dialog = await ask(action)
    const before = detail(expected.shows[0])?.textContent
    await user.click(press(dialog, action))
    await settle()
    expect(changes()).toEqual([expected.changes])
    expect(detail(expected.shows[0])).toHaveTextContent(before!)

    answer.answer(json(200, { ...person, ...expected.changes }))
    await closed()
    expect(detail(expected.shows[0])).toHaveTextContent(expected.shows[1])
    expect(button(expected.next)).toHaveFocus()
    expect(screen.getByRole('status')).toHaveTextContent(expected.says)
    expect(changes()).toHaveLength(1)
  })

  test('shows what the API answered, not what was asked', async () => {
    const { api, PATCH, user, ask } = await openUser(cara)
    // Someone else deactivated them in the meantime.
    api.on(PATCH, () => json(200, { ...cara, role: 'administrator', active: false }))
    await user.click(press(await ask('Make admin'), 'Make admin'))
    await closed()

    expect(detail('Role')).toHaveTextContent('Admin')
    expect(detail('Status')).toHaveTextContent('Inactive')
    expect(button('Reactivate')).toBeVisible()
  })

  test('two quick presses send one request, and it cannot be cancelled meanwhile', async () => {
    const { api, PATCH, user, ask, changes } = await openUser(cara)
    const answer = lateAnswer()
    api.on(PATCH, answer.reply)
    const dialog = await ask('Deactivate')
    const confirm = press(dialog, 'Deactivate')
    act(() => {
      confirm.click()
      confirm.click()
    })
    await user.keyboard('{Escape}')
    expect(press(dialog, 'Deactivating…')).toBeInTheDocument()
    expect(press(dialog, 'Cancel')).toHaveAttribute('aria-disabled', 'true')

    answer.answer(json(200, { ...cara, active: false }))
    await closed()
    expect(changes()).toHaveLength(1)
  })

  test.each([
    ['no connection', noConnection, "Can't reach KindredCare."],
    ['a user who is gone', () => json(404, { error: 'Not Found.' }), 'This user was not found.'],
    ['a refusal without a message', () => violations(), 'This could not be saved.'],
  ])('%s is said in the question, which stays open', async (_, reply, message) => {
    const { api, PATCH, user, ask } = await openUser(cara)
    api.on(PATCH, reply)
    const dialog = await ask('Make admin')
    await user.click(press(dialog, 'Make admin'))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(message)
    expect(detail('Role')).toHaveTextContent('Agent')
    await user.click(press(dialog, 'Cancel'))
    await closed()
    expect(within(await ask('Make admin')).queryByRole('alert')).not.toBeInTheDocument()
  })
})

test.each([
  ['Make admin', 'PATCH'],
  ['Reset password', 'RESET'],
] as const)("%s shows the API's own messages, one per line", async (action, request) => {
  const { api, user, ask, ...keys } = await openUser(cara)
  api.on(keys[request], () =>
    violations(['one', 'First synthetic message.'], ['two', 'Second synthetic message.']),
  )
  const dialog = await ask(action)
  await user.click(press(dialog, action))

  const alert = await within(dialog).findByRole('alert')
  const lines = within(alert).getAllByText(/./).map(({ textContent }) => textContent)
  expect(lines).toEqual(['First synthetic message.', 'Second synthetic message.'])
})

describe('resetting a password', () => {
  test('asks, then shows the password that was sent, once accepted', async () => {
    const { api, RESET, user, ask, resets } = await openUser(cara)
    const answer = lateAnswer()
    api.on(RESET, answer.reply)
    const dialog = await ask('Reset password')
    expect(dialog).toHaveAccessibleName('Reset the password of cara@example.test?')
    expect(dialog).toHaveAccessibleDescription(
      'Their current password stops working and they are signed out.',
    )
    await user.click(press(dialog, 'Reset password'))
    await settle()
    const [body] = resets()
    expect(body).toEqual({
      temporaryPassword: expect.stringMatching(/^[a-km-np-z2-9]{4}(-[a-km-np-z2-9]{4}){3}$/),
    })
    expect(document.body).not.toHaveTextContent(body.temporaryPassword)

    answer.answer(noContent())
    const title = await heading('Temporary password')
    await waitFor(() => expect(title).toHaveFocus())
    expect(screen.getByText(body.temporaryPassword)).toBeVisible()
    expect(screen.getByText('cara@example.test')).toBeVisible()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(JSON.stringify(window.history.state)).not.toContain(body.temporaryPassword)

    // Done shows the user as the API has them now.
    api.on(`GET /api/users/${cara.id}`, () => json(200, { ...cara, mustChangePassword: true }))
    await user.click(button('Done'))
    await heading('cara@example.test')
    expect(detail('Password')).toHaveTextContent('Temporary')
    expect(document.documentElement.outerHTML).not.toContain(body.temporaryPassword)
    expect(resets()).toHaveLength(1)
  })

  test('Cancel sends nothing', async () => {
    const { user, ask, resets } = await openUser(cara)
    await user.click(press(await ask('Reset password'), 'Cancel'))
    await closed()

    expect(resets()).toEqual([])
  })

  test('without an answer, says it may have happened and shows no password', async () => {
    const { api, RESET, user, ask, resets } = await openUser(cara)
    api.on(RESET, noConnection)
    const dialog = await ask('Reset password')
    await user.click(press(dialog, 'Reset password'))
    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent(
      "Can't reach KindredCare. The password may already have been reset. Try again to get a new one.",
    )
    expect(document.body).not.toHaveTextContent(resets()[0].temporaryPassword)

    api.on(RESET, noContent)
    await user.click(press(dialog, 'Try again'))
    await heading('Temporary password')
    const [first, second] = resets().map(({ temporaryPassword }) => temporaryPassword)
    expect(second).not.toBe(first)
    expect(screen.getByText(second)).toBeVisible()
  })

  test('the end of the session removes the password', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { api, RESET, user, ask, resets } = await openUser(cara)
    api.on(RESET, noContent)
    await user.click(press(await ask('Reset password'), 'Reset password'))
    await heading('Temporary password')
    await pass(15, 1)
    await heading('Sign in')

    expect(document.documentElement.outerHTML).not.toContain(resets()[0].temporaryPassword)
  })
})

test('your own account offers no action, and leads to Change password', async () => {
  const { user } = await openUser(self)

  expect(screen.queryByRole('button', { name: ACTIONS })).not.toBeInTheDocument()
  const main = within(screen.getByRole('main'))
  expect(
    main.getByText(
      'This is your account. Another admin can change its role, reset its password or deactivate it.',
    ),
  ).toBeVisible()
  await user.click(main.getByRole('link', { name: 'Change password' }))
  expect(await heading('Change password')).toBeVisible()
})

test('every action can be reached and confirmed with the keyboard alone', async () => {
  const { api, PATCH, RESET, user, changes } = await openUser(cara)
  api.on(PATCH, () => json(200, { ...cara, role: 'administrator' }))
  api.on(RESET, noContent)
  await tabTo(user, 'Make admin')
  await user.keyboard('{Enter}')
  const dialog = await screen.findByRole('alertdialog')
  await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement))
  await tabTo(user, 'Make admin')
  expect(dialog).toContainElement(document.activeElement as HTMLElement)
  await user.keyboard('{Enter}')
  await closed()
  expect(changes()).toEqual([{ role: 'administrator' }])

  await waitFor(() => expect(button('Make agent')).toHaveFocus())
  await tabTo(user, 'Deactivate')
  await user.tab({ shift: true })
  expect(button('Reset password')).toHaveFocus()
  await user.keyboard('{Enter}')
  const second = await screen.findByRole('alertdialog')
  await waitFor(() => expect(second).toContainElement(document.activeElement as HTMLElement))
  await tabTo(user, 'Reset password')
  await user.keyboard('{Enter}')
  await heading('Temporary password')
  await tabTo(user, 'Done')
})
