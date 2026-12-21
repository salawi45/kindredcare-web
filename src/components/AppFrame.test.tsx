import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import type { Facility } from '@/api/facilities'
import { openAccountPanel, openApp, pass } from '@/test/app'
import { fakeApi, json, lateAnswer, noContent, notSignedIn } from '@/test/fakeApi'
import { admin, agent } from '@/test/people'

const house: Facility = {
  id: '00000000-0000-4000-8000-0000000000a1',
  name: 'Synthetic House 1',
  licenseNumber: null,
  licensedBeds: 8,
  address: '1 Synthetic Lane',
  timeZone: 'America/New_York',
  active: true,
  createdAt: '2026-12-11T09:30:00Z',
}

function frameApi(account = admin) {
  return fakeApi({
    'GET /api/me': () => json(200, account),
    'GET /api/facilities': () => json(200, [house]),
    [`GET /api/facilities/${house.id}`]: () => json(200, house),
    'GET /api/users': () => json(200, []),
    'POST /api/logout': noContent,
  })
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const menu = () => screen.getByRole('navigation', { name: 'Main' })
const menuLinks = () => within(menu()).getAllByRole('link')
const currentEntries = () =>
  menuLinks()
    .filter((link) => link.hasAttribute('aria-current'))
    .map((link) => [link.textContent, link.getAttribute('aria-current')])
const accountButton = () => screen.getByRole('button', { name: /^Your account/ })

describe('the menu', () => {
  test.each([
    ['an admin', admin, ['Residents', 'Staff', 'Locations', 'Users']],
    ['an agent', agent, ['Residents', 'Staff', 'Locations']],
  ])('shows %s their entries, once', async (_, account, entries) => {
    frameApi(account)
    openApp('/locations')
    await heading('Locations')

    expect(screen.getAllByRole('navigation', { hidden: true })).toEqual([menu()])
    expect(menuLinks().map((link) => link.textContent)).toEqual(entries)
  })

  test.each([
    ['/locations', 'Locations', [['Locations', 'page']]],
    [`/locations/${house.id}`, house.name, [['Locations', 'page']]],
    [`/locations/${house.id}/edit`, `Edit ${house.name}`, [['Locations', 'page']]],
    ['/users', 'Users', [['Users', 'page']]],
    ['/users/new', 'Add user', [['Users', 'page']]],
    ['/change-password', 'Change password', []],
  ])('at %s marks the right entry as current', async (address, title, current) => {
    frameApi()
    openApp(address)
    await heading(title)

    expect(currentEntries()).toEqual(current)
  })
})

describe('the account panel', () => {
  test('shows the email, the role and the password link; Escape closes it', async () => {
    frameApi()
    const user = openApp('/locations')
    await heading('Locations')
    expect(accountButton()).toHaveAccessibleName('Your account, admin@example.test (Admin)')
    expect(accountButton()).toHaveAttribute('aria-expanded', 'false')
    const panel = await openAccountPanel(user)

    expect(accountButton()).toHaveAttribute('aria-expanded', 'true')
    expect(within(panel).getByText('admin@example.test')).toBeVisible()
    expect(within(panel).getByText('Admin')).toBeVisible()
    expect(within(panel).getByRole('link', { name: 'Change password' })).toBeVisible()
    expect(within(panel).queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(panel).not.toBeInTheDocument())
    await waitFor(() => expect(accountButton()).toHaveFocus())
  })

  test('following its link closes it and opens the page, focus on the heading', async () => {
    frameApi()
    const user = openApp('/locations')
    await heading('Locations')
    const panel = await openAccountPanel(user)
    await user.click(within(panel).getByRole('link', { name: 'Change password' }))

    const opened = await heading('Change password')
    await waitFor(() => expect(panel).not.toBeInTheDocument())
    await waitFor(() => expect(opened).toHaveFocus())
  })

  test('following its link on that same page closes it, focus back on the button', async () => {
    frameApi()
    const user = openApp('/change-password')
    await heading('Change password')
    const panel = await openAccountPanel(user)
    await user.click(within(panel).getByRole('link', { name: 'Change password' }))

    await waitFor(() => expect(panel).not.toBeInTheDocument())
    await waitFor(() => expect(accountButton()).toHaveFocus())
  })

  test('choosing a menu entry closes it and opens that page, focus on the heading', async () => {
    frameApi()
    const user = openApp('/locations')
    await heading('Locations')
    const panel = await openAccountPanel(user)
    await user.click(within(menu()).getByRole('link', { name: 'Users' }))

    const opened = await heading('Users')
    await waitFor(() => expect(panel).not.toBeInTheDocument())
    await waitFor(() => expect(opened).toHaveFocus())
  })

  test("the browser's Back closes it, focus on the heading", async () => {
    frameApi()
    const user = openApp('/locations')
    await heading('Locations')
    await user.click(within(menu()).getByRole('link', { name: 'Users' }))
    await heading('Users')
    const panel = await openAccountPanel(user)
    act(() => window.history.back())

    const opened = await heading('Locations')
    await waitFor(() => expect(panel).not.toBeInTheDocument())
    await waitFor(() => expect(opened).toHaveFocus())
  })

  test('a press outside closes it', async () => {
    frameApi()
    const user = openApp('/locations')
    await heading('Locations')
    const panel = await openAccountPanel(user)
    await user.click(screen.getByText('KindredCare'))

    await waitFor(() => expect(panel).not.toBeInTheDocument())
  })
})

test.each([false, true])('signs out in one press, with the panel open: %s', async (open) => {
  const api = frameApi()
  const user = openApp('/locations')
  await heading('Locations')
  if (open) await openAccountPanel(user)
  await user.click(screen.getByRole('button', { name: 'Sign out' }))

  expect(await heading('Sign in')).toBeVisible()
  expect(api.to('POST /api/logout')).toHaveLength(1)
  expectNothingLeft()
})

/** Looks at attributes too, not only at text. */
function expectNothingLeft() {
  expect(screen.queryByRole('dialog', { hidden: true })).not.toBeInTheDocument()
  expect(document.documentElement.outerHTML).not.toMatch(/example\.test|Your account/)
}

describe('when the session ends, an open panel goes with the screen', () => {
  test('after a 401 from any request', async () => {
    const list = lateAnswer()
    frameApi().on('GET /api/facilities', list.reply)
    const user = openApp('/locations')
    await heading('Locations')
    await openAccountPanel(user)
    list.answer(notSignedIn())

    expect(await heading('Sign in')).toBeVisible()
    expectNothingLeft()
  })

  test('at the 15-minute limit', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    frameApi()
    const user = openApp('/locations')
    await heading('Locations')
    const panel = await openAccountPanel(user)
    // Past the limit in one step, as after a sleep: nothing else closes the panel first.
    vi.setSystemTime(Date.now() + 15 * 60 * 1000)
    expect(panel).toBeInTheDocument()
    await pass(0, 1)

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sign in')
    expectNothingLeft()
  })

  test('after a message from another tab', async () => {
    const api = frameApi()
    const user = openApp('/locations')
    await heading('Locations')
    await openAccountPanel(user)
    api.on('GET /api/me', lateAnswer().reply)
    const otherTab = new BroadcastChannel('kindredcare-session')
    act(() => otherTab.postMessage('session-changed'))

    // At once, before the API says who is signed in now.
    expect(await screen.findByText('Loading…')).toBeVisible()
    otherTab.close()
    expectNothingLeft()
  })
})

test('the question about still being there works over an open panel', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const api = frameApi()
  const user = openApp('/locations')
  await heading('Locations')
  await openAccountPanel(user)
  await pass(13, 1)

  const question = await screen.findByRole('alertdialog', { name: 'Are you still there?' })
  const stay = within(question).getByRole('button', { name: 'Stay signed in' })
  await waitFor(() => expect(stay).toHaveFocus())
  await user.click(stay)

  await waitFor(() => expect(question).not.toBeInTheDocument())
  expect(api.to('GET /api/me')).toHaveLength(2)
  expect(await heading('Locations')).toBeVisible()
  // The panel can be used as before.
  if (!screen.queryByRole('dialog')) await openAccountPanel(user)
  expect(screen.getByRole('link', { name: 'Change password' })).toBeVisible()
})

describe('skip to content', () => {
  test('is the first stop for Tab and moves the focus past the menu', async () => {
    frameApi()
    const user = openApp('/locations')
    const opened = await heading('Locations')
    await screen.findByText(house.name)
    await waitFor(() => expect(opened).toHaveFocus())
    const skip = screen.getByRole('link', { name: 'Skip to content' })
    expect(skip.compareDocumentPosition(opened)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

    act(() => opened.blur())
    await user.tab()
    expect(skip).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('main')).toHaveFocus()
    expect(window.location.hash).toBe('')
    await user.tab()
    expect(screen.getByRole('link', { name: 'Add location' })).toHaveFocus()
  })
})

test.each([
  ['sign-in', notSignedIn, 'Sign in'],
  [
    'the forced password change',
    () => json(200, { ...admin, mustChangePassword: true }),
    'Choose a new password',
  ],
])('%s has no menu, no top bar and no skip link', async (_, me, title) => {
  frameApi().on('GET /api/me', me)
  openApp('/locations')
  await heading(title)

  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  expect(screen.queryByRole('banner')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Your account/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Skip to content' })).not.toBeInTheDocument()
})
