import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { openApp, pass, settle, tabTo } from '@/test/app'
import { json, lateAnswer, noConnection, violations } from '@/test/fakeApi'
import { agent } from '@/test/people'
import { cara, dana, omar, self, usersApi } from '@/test/users'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const button = (name: string) => screen.getByRole('button', { name })
const detail = (label: string) => screen.getByText(label).nextElementSibling
const emails = () =>
  within(screen.getByRole('main'))
    .queryAllByRole('link', { name: /@example\.test/ })
    .map(({ textContent }) => /^[a-z]+/.exec(textContent)?.[0])
const PASSWORD = /[a-z2-9]{4}(-[a-z2-9]{4}){3}/

describe('an agent', () => {
  test('has no Users entry', async () => {
    usersApi(agent)
    openApp('/locations')
    await heading('Locations')

    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument()
  })

  test.each(['/users', '/users/new', `/users/${cara.id}`])(
    'has no access to %s, and nothing is asked of the API',
    async (address) => {
      const api = usersApi(agent)
      openApp(address)

      expect(await screen.findByText("You don't have access to this page.")).toBeVisible()
      await settle()
      expect(api.sent.filter(({ path }) => path.startsWith('/api/users'))).toEqual([])
    },
  )
})

describe('the list', () => {
  async function openList() {
    const api = usersApi()
    const user = openApp('/locations')
    await user.click(await screen.findByRole('link', { name: 'Users' }))
    await screen.findByText('4 users')
    return { api, user }
  }

  test('shows every user in the order of the API, and the whole row opens one', async () => {
    const { user } = await openList()
    const rows = within(screen.getByRole('main')).getAllByRole('link', { name: /@/ })

    expect(rows.map((row) => row.getAttribute('href'))).toEqual(
      [self, cara, dana, omar].map(({ id }) => `/users/${id}`),
    )
    expect(rows[0]).toHaveAccessibleName('admin@example.test Admin You')
    expect(rows[1]).toHaveAccessibleName('cara@example.test Agent')
    expect(rows[2]).toHaveAccessibleName('dana@example.test Agent Inactive Temporary password')
    expect(rows[3]).toHaveAccessibleName('omar@example.test Admin')
    await user.click(within(rows[1]).getByText('Agent'))
    expect(await heading('cara@example.test')).toBeVisible()
  })

  test('search and filter work together, and the address never changes', async () => {
    const { api, user } = await openList()
    const pushed = vi.spyOn(window.history, 'pushState')
    const replaced = vi.spyOn(window.history, 'replaceState')
    const search = screen.getByRole('searchbox', { name: 'Search by email' })
    const filter = within(screen.getByRole('radiogroup', { name: 'Status' }))
    expect(filter.getByRole('radio', { name: 'All' })).toBeChecked()

    await user.type(search, ' A@Example')
    expect(emails()).toEqual(['cara', 'dana'])
    expect(screen.getByRole('status')).toHaveTextContent('2 users')
    await user.click(filter.getByRole('radio', { name: 'Active' }))
    expect(emails()).toEqual(['cara'])
    expect(screen.getByRole('status')).toHaveTextContent('1 user')
    await user.click(filter.getByRole('radio', { name: 'Inactive' }))
    expect(emails()).toEqual(['dana'])
    await user.type(search, '{Enter}')
    await user.clear(search)
    await user.type(search, 'cara')
    expect(emails()).toEqual([])
    expect(screen.getByRole('status')).toHaveTextContent('No users match.')

    await user.click(button('Show all users'))
    expect(emails()).toEqual(['admin', 'cara', 'dana', 'omar'])
    expect(search).toHaveValue('')
    expect(search).toHaveFocus()
    expect(filter.getByRole('radio', { name: 'All' })).toBeChecked()

    expect(window.location.href).toMatch(/\/users$/)
    expect(pushed).not.toHaveBeenCalled()
    expect(replaced).not.toHaveBeenCalled()
    expect(api.to('GET /api/users')).toHaveLength(1)
  })

  test('can be loaded again after a lost connection', async () => {
    const api = usersApi()
    const answer = () => json(200, [self])
    api.on('GET /api/users', noConnection)
    const user = openApp('/users')
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach KindredCare.")

    api.on('GET /api/users', answer)
    await user.click(button('Try again'))
    expect(await screen.findByText('1 user')).toBeVisible()
  })
})

describe('the details', () => {
  test('show everything about a user, and the title names nobody', async () => {
    usersApi()
    openApp(`/users/${dana.id}`)
    await heading('dana@example.test')

    expect(detail('Email')).toHaveTextContent('dana@example.test')
    expect(detail('Role')).toHaveTextContent('Agent')
    expect(detail('Status')).toHaveTextContent('Inactive')
    expect(detail('Password')).toHaveTextContent('Temporary')
    expect(detail('Added')).toHaveTextContent('December 11, 2026')
    expect(document.title).toBe('User · KindredCare')
  })

  test('say when the person chose their own password', async () => {
    usersApi()
    openApp(`/users/${cara.id}`)
    await heading('cara@example.test')

    expect(detail('Password')).toHaveTextContent('Chosen by the user')
  })

  test('say when there is no such user', async () => {
    usersApi().on(`GET /api/users/${cara.id}`, () => json(404, { error: 'Not Found.' }))
    openApp(`/users/${cara.id}`)

    expect(await screen.findByRole('alert')).toHaveTextContent('This user was not found.')
  })
})

describe('adding a user', () => {
  const added = { ...cara, mustChangePassword: true }

  async function openForm() {
    const api = usersApi()
    api.on('POST /api/users', () => json(201, added))
    api.on(`GET /api/users/${cara.id}`, () => json(200, added))
    const user = openApp('/users')
    await user.click(await screen.findByRole('link', { name: 'Add user' }))
    await heading('Add user')
    return { api, user, sent: () => api.to('POST /api/users').map(({ body }) => body) }
  }

  async function fillIn(user: ReturnType<typeof openApp>) {
    await user.type(screen.getByLabelText('Email'), ' cara@example.test ')
    await user.click(screen.getByRole('radio', { name: 'Agent' }))
  }

  /** Adds someone and returns the password that was sent. */
  async function add() {
    const form = await openForm()
    await fillIn(form.user)
    await form.user.click(button('Save'))
    await heading('Temporary password')
    const [body] = form.sent() as [{ temporaryPassword: string }]
    return { ...form, password: body.temporaryPassword }
  }

  function expectNowhere(password: string) {
    expect(document.documentElement.outerHTML).not.toContain(password)
    expect(JSON.stringify(window.history.state)).not.toContain(password)
    expect(window.location.href).not.toContain(password)
    expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }])).not.toContain(password)
  }

  test('sends exactly the three fields, and shows the password only once accepted', async () => {
    const { api, user, sent } = await openForm()
    const answer = lateAnswer()
    api.on('POST /api/users', answer.reply)
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      "Check it carefully. The email can't be changed later.",
    )
    await fillIn(user)
    await user.click(button('Save'))
    expect(button('Saving…')).toBeInTheDocument()
    const [body] = sent() as [{ temporaryPassword: string }]
    expect(body).toEqual({
      email: 'cara@example.test',
      role: 'agent',
      temporaryPassword: expect.stringMatching(new RegExp(`^${PASSWORD.source}$`)),
    })
    await settle()
    expectNowhere(body.temporaryPassword)

    answer.answer(json(201, added))
    expect(await screen.findByText(body.temporaryPassword)).toBeVisible()
    expect(screen.getByText('cara@example.test')).toBeVisible()
    expect(
      screen.getByText(
        'Give this password to the person directly. It is shown only once. They will choose their own when they sign in.',
      ),
    ).toBeVisible()
    expect(within(screen.getByRole('main')).getAllByRole('button')).toEqual([button('Done')])
    expect(sent()).toHaveLength(1)
  })

  test('after Done the password is nowhere, also after going back and forward', async () => {
    const { user, password } = await add()
    expect(JSON.stringify(window.history.state)).not.toContain(password)
    await user.click(button('Done'))
    await heading('cara@example.test')
    expect(detail('Password')).toHaveTextContent('Temporary')
    expectNowhere(password)

    act(() => window.history.back())
    await heading('Users')
    expectNowhere(password)
    act(() => window.history.forward())
    await heading('cara@example.test')
    expectNowhere(password)
  })

  test('a reload removes the password', async () => {
    const { password } = await add()
    cleanup()
    openApp(window.location.pathname)
    await heading('Add user')

    expectNowhere(password)
  })

  test('leaving with the menu removes the password', async () => {
    const { user, password } = await add()
    await user.click(screen.getByRole('link', { name: 'Users' }))
    await heading('Users')

    expectNowhere(password)
  })

  test('a page the browser froze when it was left does not bring it back', async () => {
    const { user, password } = await add()
    fireEvent(window, new Event('pagehide'))

    expectNowhere(password)
    expect(screen.getByText(/^The password is no longer shown\./)).toBeVisible()
    await user.click(button('Done'))
    expect(await heading('cara@example.test')).toBeVisible()
  })

  test('the end of the session removes the password', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { password } = await add()
    await pass(15, 1)
    await heading('Sign in')

    expectNowhere(password)
  })

  test('a 422 on the email shows at its field and keeps what was typed', async () => {
    const { api, user } = await openForm()
    api.on('POST /api/users', () =>
      violations(['email', 'An account with this email already exists.']),
    )
    await fillIn(user)
    await user.click(button('Save'))

    const email = screen.getByLabelText('Email')
    await waitFor(() => expect(email).toHaveFocus())
    expect(email).toBeInvalid()
    expect(email).toHaveAccessibleDescription(
      "An account with this email already exists. Check it carefully. The email can't be changed later.",
    )
    expect(email).toHaveValue('cara@example.test')
    expect(screen.getByRole('radio', { name: 'Agent' })).toBeChecked()
    expect(screen.getByRole('main').textContent).not.toMatch(PASSWORD)
  })

  test('a 422 about the password, which has no field, is not silent', async () => {
    const { api, user } = await openForm()
    api.on('POST /api/users', () => violations(['temporaryPassword', 'Synthetic message.']))
    await fillIn(user)
    await user.click(button('Save'))

    expect(await screen.findByRole('alert')).toHaveTextContent('Synthetic message.')
  })

  test('preselects no role, and saving without one says so at the role', async () => {
    const { user, sent } = await openForm()
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked()
    await user.type(screen.getByLabelText('Email'), 'cara@example.test{Enter}')

    const role = screen.getByRole('radiogroup', { name: 'Role' })
    expect(role).toHaveAttribute('aria-invalid', 'true')
    expect(role).toHaveAccessibleDescription('Choose a role.')
    await waitFor(() => expect(role).toContainElement(document.activeElement as HTMLElement))
    expect(screen.getByLabelText('Email')).toBeValid()
    await settle()
    expect(sent()).toEqual([])
  })

  test('with everything missing, asks for both and starts at the email', async () => {
    const { user, sent } = await openForm()
    await user.click(button('Save'))

    expect(screen.getByLabelText('Email')).toHaveFocus()
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(/^Enter an email\./)
    expect(screen.getByText('Choose a role.')).toBeVisible()
    expect(sent()).toEqual([])
  })

  test('without an answer, says the user may exist, sends nothing more, and leads to the list', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { api, user, sent } = await openForm()
    api.on('POST /api/users', noConnection)
    await fillIn(user)
    await user.click(button('Save'))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      "Can't reach KindredCare. The user may already have been added. Check the list before trying again.",
    )
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    expect(screen.getByRole('main').textContent).not.toMatch(PASSWORD)
    await pass(5)
    expect(sent()).toHaveLength(1)
    await user.click(within(alert).getByRole('link', { name: 'Go to the list' }))
    expect(await heading('Users')).toBeVisible()
  })

  test('pressing Save twice quickly sends one request', async () => {
    const { user, sent } = await openForm()
    await fillIn(user)
    const save = button('Save')
    act(() => {
      save.click()
      save.click()
    })
    await heading('Temporary password')

    expect(sent()).toHaveLength(1)
  })
})

test('a user can be found and one added with the keyboard alone', async () => {
  const api = usersApi()
  api.on('POST /api/users', () => json(201, cara))
  const user = openApp('/users')
  await heading('Users')
  await screen.findByText('4 users')

  // The chips are one stop for Tab, and the arrows move between them.
  await tabTo(user, 'All')
  await user.keyboard('{ArrowRight}{ArrowRight}')
  await waitFor(() => expect(screen.getByRole('radio', { name: 'Inactive' })).toBeChecked())
  expect(emails()).toEqual(['dana'])
  await user.tab()
  expect(document.activeElement).toHaveAccessibleName(/^dana@example\.test/)

  await user.tab({ shift: true })
  await user.tab({ shift: true })
  await user.tab({ shift: true })
  expect(screen.getByRole('link', { name: 'Add user' })).toHaveFocus()
  await user.keyboard('{Enter}')
  const opened = await heading('Add user')
  await waitFor(() => expect(opened).toHaveFocus())
  await tabTo(user, 'Email')
  await user.keyboard('cara@example.test')

  // The role cards are one radio group.
  await user.tab()
  const [first, second] = within(screen.getByRole('radiogroup', { name: 'Role' })).getAllByRole(
    'radio',
  )
  expect(first).toHaveFocus()
  expect(first).toHaveAccessibleName('Admin')
  expect(first).toHaveAccessibleDescription('Manages users, locations and staff records.')
  expect(second).toHaveAccessibleName('Agent')
  expect(second).toHaveAccessibleDescription(
    "Everyday work. Sees locations but can't change them or manage users.",
  )
  await user.keyboard('{ArrowDown}')
  await waitFor(() => expect(second).toBeChecked())
  expect(first).not.toBeChecked()
  expect(second).toHaveFocus()
  await user.tab()
  expect(button('Save')).toHaveFocus()
  await user.keyboard('{Enter}')

  await heading('Temporary password')
  await tabTo(user, 'Done')
  expect(api.to('POST /api/users')).toHaveLength(1)
})
