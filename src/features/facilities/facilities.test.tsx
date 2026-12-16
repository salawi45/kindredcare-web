import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import type { Account } from '@/api/authentication'
import type { Facility } from '@/api/facilities'
import {
  fakeApi,
  json,
  lateAnswer,
  noConnection,
  noContent,
  notSignedIn,
  passwordChangeRequired,
  violations,
} from '@/test/fakeApi'
import { openApp, pass, settle, signIn, tabTo } from '@/test/app'
import { admin, agent } from '@/test/people'

const house1: Facility = {
  id: '00000000-0000-4000-8000-0000000000a1',
  name: 'Synthetic House 1',
  licenseNumber: 'SYN-0001',
  licensedBeds: 8,
  address: '1 Synthetic Lane\nExampletown',
  timeZone: 'America/New_York',
  active: true,
  createdAt: '2026-12-11T09:30:00Z',
}
const house2: Facility = {
  ...house1,
  id: '00000000-0000-4000-8000-0000000000a2',
  name: 'Synthetic House 2',
  licenseNumber: null,
  licensedBeds: 1,
  active: false,
}
const ONE = `/api/facilities/${house1.id}`
const PAGE = `/locations/${house1.id}`

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const button = (name: string) => screen.getByRole('button', { name })

function locationsApi(account: Account = admin) {
  return fakeApi({
    'GET /api/me': () => json(200, account),
    'POST /api/logout': noContent,
    'GET /api/facilities': () => json(200, [house1, house2]),
    [`GET ${ONE}`]: () => json(200, house1),
    [`GET /api/facilities/${house2.id}`]: () => json(200, house2),
  })
}

describe('the list', () => {
  test('shows every location, and the whole row opens it', async () => {
    locationsApi()
    const user = openApp('/locations')
    const rows = await screen.findAllByRole('link', { name: /licensed bed/ })

    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveAccessibleName('Synthetic House 1 8 licensed beds')
    expect(rows[1]).toHaveAccessibleName('Synthetic House 2 1 licensed bed Inactive')
    await user.click(screen.getByText('8 licensed beds'))
    const opened = await heading('Synthetic House 1')
    await waitFor(() => expect(opened).toHaveFocus())
    expect(window.location.pathname).toBe(PAGE)
  })

  test('says so when there are none', async () => {
    locationsApi().on('GET /api/facilities', () => json(200, []))
    openApp('/locations')

    expect(await screen.findByText('There are no locations yet.')).toBeVisible()
  })

  test('can be loaded again after a lost connection', async () => {
    const api = locationsApi()
    api.on('GET /api/facilities', noConnection)
    const user = openApp('/locations')
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach KindredCare.")

    api.on('GET /api/facilities', () => json(200, [house1]))
    await user.click(button('Try again'))
    expect(await screen.findByText('Synthetic House 1')).toBeVisible()
  })
})

describe('the details', () => {
  const detail = (label: string) => screen.getByText(label).nextElementSibling

  test('shows everything about a location', async () => {
    locationsApi()
    openApp(PAGE)
    await heading('Synthetic House 1')

    expect(detail('License number')).toHaveTextContent('SYN-0001')
    expect(detail('Licensed beds')).toHaveTextContent('8')
    expect(detail('Address')?.textContent).toBe('1 Synthetic Lane\nExampletown')
    expect(detail('Time zone')).toHaveTextContent('Eastern — America/New_York')
    expect(detail('Status')).toHaveTextContent('Active')
    expect(detail('Added')).toHaveTextContent('December 11, 2026')
  })

  test('says when no license number is recorded, and does not name the place in the title', async () => {
    locationsApi()
    openApp(`/locations/${house2.id}`)
    await heading('Synthetic House 2')

    expect(detail('License number')).toHaveTextContent('None recorded')
    expect(document.title).toBe('Location · KindredCare')
  })

  test('says when there is no such location', async () => {
    locationsApi().on(`GET ${ONE}`, () => json(404, { error: 'Not Found.' }))
    openApp(PAGE)

    expect(await screen.findByRole('alert')).toHaveTextContent('This location was not found.')
  })
})

describe('an agent', () => {
  test('sees the list and the details, and nothing to change them with', async () => {
    const api = locationsApi(agent)
    const user = openApp('/locations')
    await user.click(await screen.findByRole('link', { name: /Synthetic House 1/ }))
    await heading('Synthetic House 1')
    const pattern = /add|edit|deactivate|reactivate/i

    expect(screen.queryByRole('button', { name: pattern })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: pattern })).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Locations' }))
    await screen.findByRole('link', { name: /Synthetic House 1/ })
    expect(screen.queryByRole('link', { name: pattern })).not.toBeInTheDocument()
    expect(api.sent.every(({ method }) => method === 'GET')).toBe(true)
  })

  test.each(['/locations/new', `${PAGE}/edit`])('has no access to %s', async (address) => {
    const api = locationsApi(agent)
    openApp(address)

    expect(await screen.findByText("You don't have access to this page.")).toBeVisible()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(api.to(`GET ${ONE}`)).toHaveLength(0)
  })
})

describe('adding a location', () => {
  async function fillIn(user: ReturnType<typeof openApp>) {
    await user.type(await screen.findByLabelText('Name'), 'Synthetic House 1')
    await user.type(screen.getByLabelText('License number (optional)'), 'SYN-0001')
    await user.type(screen.getByLabelText('Licensed beds'), '8')
    await user.type(screen.getByLabelText('Address'), '1 Synthetic Lane{Enter}Exampletown')
    await user.selectOptions(screen.getByLabelText('Time zone'), 'America/New_York')
  }

  test('sends exactly the fields of the contract, then shows the new location', async () => {
    const api = locationsApi()
    api.on('POST /api/facilities', () => json(201, house1))
    const user = openApp('/locations')
    await user.click(await screen.findByRole('link', { name: 'Add location' }))
    await heading('Add location')
    await fillIn(user)
    await user.click(button('Save'))

    expect(await heading('Synthetic House 1')).toBeVisible()
    expect(api.to('POST /api/facilities').map(({ body }) => body)).toEqual([
      {
        name: 'Synthetic House 1',
        licenseNumber: 'SYN-0001',
        licensedBeds: 8,
        address: '1 Synthetic Lane\nExampletown',
        timeZone: 'America/New_York',
      },
    ])
  })

  test('shows each API message at its field and keeps what was typed', async () => {
    const api = locationsApi()
    api.on('POST /api/facilities', () =>
      violations(
        ['timeZone', 'This value is not a valid timezone.'],
        ['name', 'A location with this name already exists.'],
      ),
    )
    const user = openApp('/locations/new')
    await fillIn(user)
    await user.click(button('Save'))

    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveFocus())
    expect(screen.getByLabelText('Name')).toBeInvalid()
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription(
      'A location with this name already exists.',
    )
    expect(screen.getByLabelText('Time zone')).toBeInvalid()
    expect(screen.getByLabelText('Time zone')).toHaveAccessibleDescription(
      'This value is not a valid timezone.',
    )
    expect(screen.getByLabelText('Address')).toBeValid()
    expect(screen.getByLabelText('Name')).toHaveValue('Synthetic House 1')
    expect(screen.getByLabelText('Licensed beds')).toHaveValue('8')
    expect(screen.getByLabelText('Address')).toHaveValue('1 Synthetic Lane\nExampletown')
    expect(screen.getByLabelText('Time zone')).toHaveValue('America/New_York')
  })

  test('shows a message about no field above the form', async () => {
    locationsApi().on('POST /api/facilities', () => violations(['', 'Synthetic message.']))
    const user = openApp('/locations/new')
    await fillIn(user)
    await user.click(button('Save'))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Synthetic message.')
    expect(
      alert.compareDocumentPosition(screen.getByLabelText('Name')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(alert).toContainElement(document.activeElement as HTMLElement)
  })

  test('asks for what is missing without sending anything', async () => {
    const api = locationsApi()
    const user = openApp('/locations/new')
    await user.type(await screen.findByLabelText('Licensed beds'), 'eight')
    await user.click(button('Save'))

    expect(screen.getByLabelText('Name')).toHaveFocus()
    expect(screen.getByLabelText('Licensed beds')).toHaveAccessibleDescription(
      'Enter the number of licensed beds, from 1 to 9999.',
    )
    expect(screen.getByLabelText('Address')).toBeInvalid()
    expect(screen.getByLabelText('Time zone')).toBeInvalid()
    expect(screen.getByLabelText('License number (optional)')).toBeValid()
    expect(api.to('POST /api/facilities')).toHaveLength(0)
  })

  test('pressing Save twice quickly sends one request', async () => {
    const api = locationsApi()
    const created = lateAnswer()
    api.on('POST /api/facilities', created.reply)
    const user = openApp('/locations/new')
    await fillIn(user)
    const save = button('Save')
    act(() => {
      save.click()
      save.click()
    })
    await user.type(screen.getByLabelText('Name'), '{Enter}')

    expect(button('Saving…')).toHaveAttribute('aria-disabled', 'true')
    created.answer(json(201, house1))
    await heading('Synthetic House 1')
    expect(api.to('POST /api/facilities')).toHaveLength(1)
  })

  test('offers US zones first, then current names only, and preselects nothing', async () => {
    locationsApi()
    openApp('/locations/new')
    const select = await screen.findByLabelText('Time zone')
    const [us, others] = within(select).getAllByRole('group')

    expect(select).toHaveValue('')
    expect(us).toHaveAccessibleName('United States')
    expect(within(us).getAllByRole('option')[0]).toHaveTextContent('Eastern — America/New_York')
    const names = within(others)
      .getAllByRole('option')
      .map(({ textContent }) => textContent)
    expect(names).toContain('Asia/Kolkata')
    expect(names).not.toContain('Asia/Calcutta')
    expect(names).not.toContain('America/New_York')
    expect(new Set(names).size).toBe(names.length)
  })
})

describe('editing a location', () => {
  async function openEdit(facility = house1) {
    const api = locationsApi()
    api.on(`GET ${ONE}`, () => json(200, facility))
    api.on(`PATCH ${ONE}`, () => json(200, facility))
    const user = openApp(PAGE)
    await user.click(await screen.findByRole('link', { name: 'Edit' }))
    await heading('Edit Synthetic House 1')
    return { api, user, changes: () => api.to(`PATCH ${ONE}`).map(({ body }) => body) }
  }

  test('sends only the address when only the address changed', async () => {
    const { user, changes } = await openEdit()
    await user.clear(screen.getByLabelText('Address'))
    await user.type(screen.getByLabelText('Address'), '2 Synthetic Lane')
    await user.click(button('Save'))

    expect(await heading('Synthetic House 1')).toBeVisible()
    expect(changes()).toEqual([{ address: '2 Synthetic Lane' }])
  })

  test('emptying the license number sends an empty text', async () => {
    const { user, changes } = await openEdit()
    await user.clear(screen.getByLabelText('License number (optional)'))
    await user.click(button('Save'))

    await heading('Synthetic House 1')
    expect(changes()).toEqual([{ licenseNumber: '' }])
  })

  test('sends the beds as a number', async () => {
    const { user, changes } = await openEdit()
    await user.clear(screen.getByLabelText('Licensed beds'))
    await user.type(screen.getByLabelText('Licensed beds'), '9')
    await user.click(button('Save'))

    await heading('Synthetic House 1')
    expect(changes()).toEqual([{ licensedBeds: 9 }])
  })

  test('saving without a change sends nothing and goes back', async () => {
    const { user, changes } = await openEdit()
    await user.click(button('Save'))

    expect(await heading('Synthetic House 1')).toBeVisible()
    expect(window.location.pathname).toBe(PAGE)
    expect(changes()).toEqual([])
  })

  test('keeps a stored time zone the browser does not know', async () => {
    const { user, changes } = await openEdit({ ...house1, timeZone: 'Synthetic/Zone' })

    expect(screen.getByLabelText('Time zone')).toHaveValue('Synthetic/Zone')
    await user.type(screen.getByLabelText('Name'), ' B')
    await user.click(button('Save'))
    await heading('Synthetic House 1')
    expect(changes()).toEqual([{ name: 'Synthetic House 1 B' }])
  })
})

describe('deactivating and reactivating', () => {
  test('deactivating asks first, and shows what the API answered', async () => {
    const api = locationsApi()
    const changed = lateAnswer()
    api.on(`PATCH ${ONE}`, changed.reply)
    const user = openApp(PAGE)
    await user.click(await screen.findByRole('button', { name: 'Deactivate' }))
    let dialog = await screen.findByRole('alertdialog', {
      name: 'Deactivate Synthetic House 1?',
    })
    expect(dialog).toHaveAccessibleDescription('It stays in the list and its history is kept.')

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(api.to(`PATCH ${ONE}`)).toHaveLength(0)

    await user.click(button('Deactivate'))
    dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }))
    expect(within(dialog).getByRole('button', { name: 'Deactivating…' })).toBeInTheDocument()
    expect(screen.queryByText('Inactive')).not.toBeInTheDocument()

    changed.answer(json(200, { ...house1, active: false }))
    expect(await screen.findByRole('button', { name: 'Reactivate' })).toBeVisible()
    expect(screen.getAllByText('Inactive')).not.toHaveLength(0)
    expect(screen.getByRole('status')).toHaveTextContent('Synthetic House 1 is now inactive.')
    expect(api.to(`PATCH ${ONE}`).map(({ body }) => body)).toEqual([{ active: false }])
  })

  test('reactivating does not ask', async () => {
    const api = locationsApi()
    api.on(`PATCH /api/facilities/${house2.id}`, () => json(200, { ...house2, active: true }))
    const user = openApp(`/locations/${house2.id}`)
    await user.click(await screen.findByRole('button', { name: 'Reactivate' }))

    expect(await screen.findByRole('button', { name: 'Deactivate' })).toBeVisible()
    expect(screen.queryByText('Inactive')).not.toBeInTheDocument()
  })

  test('a failure is shown in the question, which stays open', async () => {
    locationsApi().on(`PATCH ${ONE}`, noConnection)
    const user = openApp(PAGE)
    await user.click(await screen.findByRole('button', { name: 'Deactivate' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent("Can't reach KindredCare.")
  })

  test.each([
    ["shows the API's message", [['active', 'Synthetic message.']], 'Synthetic message.'],
    [
      'without a message says so in general',
      [],
      'This could not be saved. Check what you entered and try again.',
    ],
  ] as [string, [string, string][], string][])('a refusal %s', async (_, list, message) => {
    locationsApi().on(`PATCH ${ONE}`, () => violations(...list))
    const user = openApp(PAGE)
    await user.click(await screen.findByRole('button', { name: 'Deactivate' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }))

    expect((await within(dialog).findByRole('alert')).textContent).toBe(message)
  })
})

describe('when the session changes', () => {
  test('a temporary password keeps locations out of reach and asks for none', async () => {
    const api = locationsApi({ ...admin, mustChangePassword: true })
    openApp('/locations')

    expect(await heading('Choose a new password')).toBeVisible()
    await settle()
    expect(api.sent.map(({ path }) => path)).toEqual(['/api/me'])
  })

  test('a 403 for a password change on any call shows the password change', async () => {
    locationsApi().on('GET /api/facilities', passwordChangeRequired)
    openApp('/locations')

    expect(await heading('Choose a new password')).toBeVisible()
  })

  test('a 401 on any call clears everything and shows sign-in', async () => {
    const api = locationsApi()
    const user = openApp('/locations')
    await screen.findByText('Synthetic House 1')
    api.on(`GET ${ONE}`, notSignedIn)
    await user.click(screen.getByRole('link', { name: /Synthetic House 1/ }))

    expect(await heading('Sign in')).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Your session ended. Please sign in again.',
    )
    expect(document.body).not.toHaveTextContent('Synthetic House')
  })

  test('after 15 minutes the names are gone, without calling logout', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const api = locationsApi()
    openApp('/locations')
    await screen.findByText('Synthetic House 1')
    await pass(13, 1)
    expect(await screen.findByRole('alertdialog')).toBeVisible()
    await pass(2)

    expect(await heading('Sign in')).toBeVisible()
    expect(document.body).not.toHaveTextContent('Synthetic House')
    expect(api.to('POST /api/logout')).toHaveLength(0)
  })

  test('after 20 minutes asleep the names are gone as soon as the page is visible', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const api = locationsApi()
    openApp('/locations')
    await screen.findByText('Synthetic House 1')
    vi.setSystemTime(Date.now() + 20 * 60 * 1000)
    act(() => {
      fireEvent(document, new Event('visibilitychange'))
    })

    expect(document.body).not.toHaveTextContent('Synthetic House')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sign in')
    expect(api.to('POST /api/logout')).toHaveLength(0)
  })

  /** Everything that was ever on the page from now on, however briefly. */
  function watchPage() {
    const seen: string[] = []
    const observer = new MutationObserver(() => seen.push(document.body.textContent ?? ''))
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    return { seen, stop: () => observer.disconnect() }
  }

  test.each([
    ['a late list', json(200, [{ ...house1, name: 'Old answer' }])],
    ['a late 401', notSignedIn()],
    ['a late forced password change', passwordChangeRequired()],
  ])('the next person is not affected by %s from before', async (_, old) => {
    const api = locationsApi()
    const user = openApp('/locations')
    await screen.findByText('Synthetic House 1')

    const late = lateAnswer()
    api.on('GET /api/facilities', late.reply)
    await user.click(screen.getByRole('link', { name: /Synthetic House 1/ }))
    await heading('Synthetic House 1')
    await user.click(screen.getByRole('link', { name: 'Locations' }))
    await screen.findByText('Loading…')
    await user.click(button('Sign out'))
    await heading('Sign in')

    const page = watchPage()
    const second = lateAnswer()
    api.on('POST /api/login', () => json(200, agent))
    api.on('GET /api/facilities', second.reply)
    await signIn(user, 'agent@example.test')
    await screen.findByText('Loading…')
    late.answer(old)
    await settle()
    expect(screen.getByText('Loading…')).toBeVisible()

    second.answer(json(200, [house2]))
    expect(await screen.findByText('Synthetic House 2')).toBeVisible()
    page.stop()
    expect(page.seen.length).toBeGreaterThan(0)
    expect(page.seen.join()).not.toMatch(/Old answer|Synthetic House 1|admin@example\.test/)
    expect(screen.getByText('agent@example.test')).toBeVisible()
  })

  test('a late answer to a save does not move the next person anywhere', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const api = locationsApi()
    const late = lateAnswer()
    api.on(`PATCH ${ONE}`, late.reply)
    const user = openApp(`${PAGE}/edit`)
    await user.type(await screen.findByLabelText('Name'), ' B')
    await user.click(button('Save'))
    await pass(15, 30)
    await heading('Sign in')
    api.on('POST /api/login', () => json(200, agent))
    await signIn(user, 'agent@example.test')
    await screen.findByText("You don't have access to this page.")
    late.answer(json(200, house1))
    await settle()

    expect(window.location.pathname).toBe(`${PAGE}/edit`)
    expect(document.body).not.toHaveTextContent('Synthetic House')
  })
})

test('every screen works with the keyboard alone, and stores and logs nothing', async () => {
  const api = locationsApi()
  api.on('GET /api/me', notSignedIn)
  api.on('POST /api/login', () => json(200, admin))
  api.on('POST /api/facilities', () => json(201, house1))
  api.on(`PATCH ${ONE}`, () => json(200, { ...house1, active: false }))
  const setItem = vi.spyOn(Storage.prototype, 'setItem')
  const user = openApp()

  await heading('Sign in')
  await tabTo(user, 'Email')
  await user.keyboard('admin@example.test')
  await tabTo(user, 'Password')
  await user.keyboard('synthetic password 1')
  await tabTo(user, 'Show password')
  await tabTo(user, 'Sign in')
  await user.keyboard('{Enter}')

  await screen.findByText('Synthetic House 1')
  await tabTo(user, 'Add location')
  await user.keyboard('{Enter}')
  await heading('Add location')
  await tabTo(user, 'Name')
  await user.keyboard('Synthetic House 1')
  await tabTo(user, 'License number (optional)')
  await tabTo(user, 'Licensed beds')
  await user.keyboard('8')
  await tabTo(user, 'Address')
  await user.keyboard('1 Synthetic Lane')
  await tabTo(user, 'Time zone')
  await user.selectOptions(screen.getByLabelText('Time zone'), 'America/New_York')
  await tabTo(user, 'Save')
  await user.keyboard('{Enter}')

  await heading('Synthetic House 1')
  await tabTo(user, 'Edit')
  await user.keyboard('{Enter}')
  await heading('Edit Synthetic House 1')
  await tabTo(user, 'Cancel')
  await user.keyboard('{Enter}')
  await heading('Synthetic House 1')
  await tabTo(user, 'Deactivate')
  await user.keyboard('{Enter}')
  const dialog = await screen.findByRole('alertdialog')
  await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement))
  await tabTo(user, 'Deactivate')
  expect(dialog).toContainElement(document.activeElement as HTMLElement)
  await user.keyboard('{Enter}')
  expect(await screen.findByRole('button', { name: 'Reactivate' })).toBeVisible()

  await tabTo(user, 'Your account, admin@example.test (Admin)')
  await user.keyboard('{Enter}')
  await screen.findByRole('link', { name: 'Change password' })
  await waitFor(() =>
    expect(screen.getByRole('link', { name: 'Change password' })).toHaveFocus(),
  )
  await user.keyboard('{Enter}')
  await heading('Change password')
  await tabTo(user, 'Current password')
  await tabTo(user, 'New password')
  await tabTo(user, 'New password again')
  await tabTo(user, 'Sign out')
  await user.keyboard('{Enter}')
  await heading('Sign in')

  // The console is checked after every test: see src/test/setup.ts.
  expect(setItem).not.toHaveBeenCalled()
})
