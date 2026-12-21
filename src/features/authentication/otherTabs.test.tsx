import { waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { Account } from '@/api/authentication'
import type { Facility } from '@/api/facilities'
import { openAccountPanel, openTab, pass, settle, signIn } from '@/test/app'
import { fakeApi, json, lateAnswer, noConnection, noContent, notSignedIn } from '@/test/fakeApi'
import { admin, agent } from '@/test/people'

type Tab = ReturnType<typeof openTab>

const house = (name: string): Facility => ({
  id: '00000000-0000-4000-8000-0000000000a1',
  name,
  licenseNumber: null,
  licensedBeds: 8,
  address: '1 Synthetic Lane',
  timeZone: 'America/New_York',
  active: true,
  createdAt: '2026-12-11T09:30:00Z',
})

const heading = ({ page }: Tab, name: string) =>
  page.findByRole('heading', { level: 1, name })
const signOut = ({ page, user }: Tab) =>
  user.click(page.getByRole('button', { name: 'Sign out' }))

/** One browser: whoever `signedIn` is, every tab's requests are theirs. */
function browser(signedIn: Account | null = admin) {
  const session = { signedIn }
  const api = fakeApi({
    'GET /api/me': () => (session.signedIn ? json(200, session.signedIn) : notSignedIn()),
    'GET /api/facilities': () =>
      session.signedIn ? json(200, [house(`Seen by ${session.signedIn.email}`)]) : notSignedIn(),
    'POST /api/logout': () => {
      session.signedIn = null
      return noContent()
    },
    'POST /api/login': () => {
      session.signedIn = agent
      return json(200, agent)
    },
  })
  return { api, session }
}

/** "Loading…" can be on the page a moment before its request is sent. */
const sent = (api: ReturnType<typeof fakeApi>, key: string, times: number) =>
  waitFor(() => expect(api.to(key)).toHaveLength(times))

/** A third tab that only listens. */
let messages: unknown[]
let listener: BroadcastChannel
beforeEach(() => {
  messages = []
  listener = new BroadcastChannel('kindredcare-session')
  listener.onmessage = ({ data }) => messages.push(data)
  window.history.replaceState(null, '', '/locations')
})
afterEach(() => listener.close())

/** Everything that is ever in a tab from now on, however briefly. */
function watch({ container }: Tab) {
  const seen: string[] = []
  const observer = new MutationObserver(() => seen.push(container.textContent ?? ''))
  observer.observe(container, { childList: true, subtree: true, characterData: true })
  return () => {
    observer.disconnect()
    return seen
  }
}

describe('two tabs', () => {
  test('signing out in one clears the other, which then shows sign-in', async () => {
    const { api } = browser()
    const [first, second] = [openTab(), openTab()]
    await first.page.findByText('Seen by admin@example.test')
    await second.page.findByText('Seen by admin@example.test')
    const asked = api.to('GET /api/me').length
    await signOut(first)

    expect(await heading(second, 'Sign in')).toBeVisible()
    expect(second.container).not.toHaveTextContent('admin@example.test')
    await settle()
    // One question from the other tab, one message, and nobody answers it.
    expect(api.to('GET /api/me')).toHaveLength(asked + 1)
    expect(api.to('POST /api/logout')).toHaveLength(1)
    expect(messages).toEqual(['session-changed'])
  })

  test('the other one clears before the API says who is signed in now', async () => {
    const { api } = browser()
    const [first, second] = [openTab(), openTab()]
    await first.page.findByText('Seen by admin@example.test')
    await second.page.findByText('Seen by admin@example.test')
    api.on('GET /api/me', lateAnswer().reply)
    await signOut(first)

    expect(await second.page.findByText('Loading…')).toBeVisible()
    expect(second.container).not.toHaveTextContent('admin@example.test')
  })

  test('after another person signs in, the other shows that person and no late answer', async () => {
    const { api, session } = browser()
    const [first, second] = [openTab(), openTab()]
    await first.page.findByText('Seen by admin@example.test')
    await second.page.findByText('Seen by admin@example.test')

    // The second tab is waiting for a list when the person changes.
    const late = lateAnswer()
    const answered = () => json(200, [house(`Seen by ${session.signedIn?.email}`)])
    const panel = await openAccountPanel(second.user, second.page)
    await second.user.click(within(panel).getByRole('link', { name: 'Change password' }))
    api.on('GET /api/facilities', late.reply)
    const lists = api.to('GET /api/facilities').length
    await second.user.click(second.page.getByRole('link', { name: 'Locations' }))
    await sent(api, 'GET /api/facilities', lists + 1)
    api.on('GET /api/facilities', answered)

    await signOut(first)
    await heading(second, 'Sign in')
    const seen = watch(second)
    await signIn(first.user, 'agent@example.test', first.page)
    expect(await second.page.findByText('Seen by agent@example.test')).toBeVisible()
    late.answer(json(200, [house('Old answer')]))
    await settle()

    expect(seen().join()).not.toMatch(/Old answer|admin@example\.test/)
    expect(second.page.getByText('agent@example.test')).toBeVisible()
    expect(messages).toEqual(['session-changed', 'session-changed'])
    expect(JSON.stringify(messages)).not.toMatch(/@|administrator|agent|0000/)
  })

  test('a person change is noticed while the first answer about it is still on its way', async () => {
    const { api, session } = browser()
    const tab = openTab()
    await tab.page.findByText('Seen by admin@example.test')
    const old = lateAnswer()
    api.on('GET /api/me', old.reply)
    listener.postMessage('session-changed')
    await sent(api, 'GET /api/me', 2)

    session.signedIn = agent
    api.on('GET /api/me', () => json(200, agent))
    listener.postMessage('session-changed')
    expect(await tab.page.findByText('agent@example.test')).toBeVisible()
    old.answer(json(200, admin))
    await settle()
    expect(tab.container).not.toHaveTextContent('admin@example.test')
  })

  test('someone signing in elsewhere while this tab signs out is not missed', async () => {
    const { api } = browser()
    const tab = openTab()
    await tab.page.findByText('Seen by admin@example.test')
    const logout = lateAnswer()
    api.on('POST /api/logout', logout.reply)
    await signOut(tab)
    api.on('GET /api/me', () => json(200, agent))
    listener.postMessage('session-changed')
    await settle()
    expect(tab.page.getByText('Signing out…')).toBeVisible()

    logout.answer(noContent())
    expect(await tab.page.findByText('agent@example.test')).toBeVisible()
  })

  test('a sign-in answered late is not ended by the session it replaced', async () => {
    const { api, session } = browser(null)
    const tab = openTab()
    const login = lateAnswer()
    api.on('POST /api/login', login.reply)
    await signIn(tab.user, 'agent@example.test', tab.page)

    // Meanwhile another tab signs the admin in, and this one starts loading their list.
    const list = lateAnswer()
    api.on('GET /api/facilities', list.reply)
    session.signedIn = admin
    listener.postMessage('session-changed')
    await tab.page.findByText('admin@example.test')
    await sent(api, 'GET /api/facilities', 1)

    api.on('GET /api/facilities', () => json(200, [house('Seen by agent@example.test')]))
    session.signedIn = agent
    login.answer(json(200, agent))
    await tab.page.findByText('Seen by agent@example.test')
    list.answer(notSignedIn())
    await settle()
    expect(tab.page.getByText('Seen by agent@example.test')).toBeVisible()
    expect(tab.container).not.toHaveTextContent('admin@example.test')
  })
})

describe('a sign-in answered after another tab changed the session', () => {
  /** The agent's sign-in is on its way while another tab signs the admin in. */
  async function lateSignIn() {
    const { api, session } = browser(null)
    const tab = openTab()
    const login = lateAnswer()
    api.on('POST /api/login', login.reply)
    await signIn(tab.user, 'agent@example.test', tab.page)

    const list = lateAnswer()
    api.on('GET /api/facilities', list.reply)
    session.signedIn = admin
    listener.postMessage('session-changed')
    await tab.page.findByText('admin@example.test')
    await sent(api, 'GET /api/facilities', 1)
    api.on('GET /api/facilities', () =>
      json(200, [house(`Seen by ${session.signedIn?.email}`)]),
    )

    return {
      api,
      session,
      tab,
      list,
      refuse: () => login.answer(notSignedIn()),
      /** As the API does: the answer brings the agent's cookie, whoever was signed in. */
      accept: () => {
        session.signedIn = agent
        login.answer(json(200, agent))
      },
    }
  }

  test('shows nobody until the API says who is signed in, then that person', async () => {
    const { api, tab, list, accept } = await lateSignIn()
    const me = lateAnswer()
    api.on('GET /api/me', me.reply)
    const asked = api.to('GET /api/me').length
    accept()
    // The question first: the admin's page also says "Loading…" while its list is late.
    await sent(api, 'GET /api/me', asked + 1)
    expect(tab.page.getByText('Loading…')).toBeVisible()
    expect(tab.container).not.toHaveTextContent('@example.test')
    const [adminsList] = api.to('GET /api/facilities')
    expect(adminsList.init.signal?.aborted).toBe(true)

    const seen = watch(tab)
    me.answer(json(200, agent))
    expect(await tab.page.findByText('Seen by agent@example.test')).toBeVisible()
    list.answer(json(200, [house('Loaded by the admin')]))
    await settle()

    expect(tab.page.getByText('agent@example.test')).toBeVisible()
    expect(seen().join()).not.toMatch(/Loaded by the admin|admin@example\.test/)
    expect(api.to('GET /api/me')).toHaveLength(asked + 1)
    expect(messages).toEqual(['session-changed'])
  })

  test('keeps the other person if the API still names them', async () => {
    const { api, session, tab, accept } = await lateSignIn()
    const seen = watch(tab)
    const asked = api.to('GET /api/me').length
    accept()
    session.signedIn = admin

    expect(await tab.page.findByText('Seen by admin@example.test')).toBeVisible()
    await settle()
    expect(tab.page.getByText('admin@example.test')).toBeVisible()
    expect(seen().join()).not.toContain('agent@example.test')
    expect(api.to('GET /api/me')).toHaveLength(asked + 1)
    expect(messages).toEqual(['session-changed'])
  })

  test('changes nothing and tells nobody when it is refused', async () => {
    const { api, tab, refuse } = await lateSignIn()
    const asked = api.to('GET /api/me').length
    const seen = watch(tab)
    refuse()
    await settle()

    expect(seen()).toEqual([])
    expect(tab.page.getByText('admin@example.test')).toBeVisible()
    expect(api.to('GET /api/me')).toHaveLength(asked)
    expect(messages).toEqual([])
  })

  test.each([
    ['the agent', agent, 'Residents'],
    ['nobody', null, 'Sign in'],
  ])('waits for a sign-out on its way, then shows %s', async (_, left, title) => {
    const { api, session, tab, accept } = await lateSignIn()
    const logout = lateAnswer()
    api.on('POST /api/logout', logout.reply)
    await signOut(tab)
    const asked = api.to('GET /api/me').length
    const seen = watch(tab)
    accept()
    await settle()
    expect(seen()).toEqual([])
    expect(tab.page.getByText('Signing out…')).toBeVisible()
    expect(api.to('GET /api/me')).toHaveLength(asked)

    session.signedIn = left
    logout.answer(noContent())
    expect(await heading(tab, title)).toBeVisible()
    expect(api.to('GET /api/me')).toHaveLength(asked + 1)
    expect(tab.container).not.toHaveTextContent('admin@example.test')
    if (left) expect(tab.page.getByText(left.email)).toBeVisible()
  })

  test('asks again when the question who is signed in is still open', async () => {
    const { api, session } = browser(null)
    const tab = openTab()
    const login = lateAnswer()
    api.on('POST /api/login', login.reply)
    await signIn(tab.user, 'agent@example.test', tab.page)
    const old = lateAnswer()
    api.on('GET /api/me', old.reply)
    listener.postMessage('session-changed')
    await sent(api, 'GET /api/me', 2)

    session.signedIn = agent
    api.on('GET /api/me', () => json(200, agent))
    const seen = watch(tab)
    login.answer(json(200, agent))
    // At the same moment: the app must not show the older answer, not even briefly.
    old.answer(json(200, admin))
    expect(await tab.page.findByText('Seen by agent@example.test')).toBeVisible()
    await settle()
    expect(seen().join()).not.toContain('admin@example.test')
    expect(api.to('GET /api/me')).toHaveLength(3)
  })
})

test('a message from another tab does not stop a sign-out on its way', async () => {
  const { api } = browser()
  const tab = openTab()
  await tab.page.findByText('Seen by admin@example.test')
  const logout = lateAnswer()
  api.on('POST /api/logout', logout.reply)
  await signOut(tab)
  listener.postMessage('session-changed')
  await settle()

  const [request] = api.to('POST /api/logout')
  expect(request.init.signal?.aborted).toBe(false)
  expect(tab.page.getByText('Signing out…')).toBeVisible()
  logout.answer(noContent())
  await settle()
  expect(api.to('POST /api/logout')).toHaveLength(1)
})

describe('no message is sent', () => {
  test('when a sign-in is refused or a sign-out gets no answer', async () => {
    const { api, session } = browser(null)
    api.on('POST /api/login', notSignedIn)
    const tab = openTab()
    await signIn(tab.user, 'agent@example.test', tab.page)
    await tab.page.findByRole('alert')
    await settle()
    expect(messages).toEqual([])

    session.signedIn = admin
    api.on('POST /api/login', () => json(200, admin))
    await tab.user.type(tab.page.getByLabelText('Password'), 'synthetic password 1{Enter}')
    await heading(tab, 'Locations')
    await settle()
    expect(messages).toEqual(['session-changed'])

    api.on('POST /api/logout', noConnection)
    await signOut(tab)
    await heading(tab, 'Sign in')
    await settle()
    expect(messages).toEqual(['session-changed'])
  })

  test('by the automatic sign-out', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    browser()
    const tab = openTab()
    await heading(tab, 'Locations')
    await pass(15)
    expect(await heading(tab, 'Sign in')).toBeVisible()
    await settle()

    expect(messages).toEqual([])
  })
})

test('a browser without BroadcastChannel works as before', async () => {
  vi.stubGlobal('BroadcastChannel', undefined)
  browser()
  const tab = openTab()
  await heading(tab, 'Locations')
  await signOut(tab)
  await heading(tab, 'Sign in')
  await signIn(tab.user, 'agent@example.test', tab.page)
  await tab.user.click(await tab.page.findByRole('link', { name: 'Locations' }))

  expect(await tab.page.findByText('Seen by agent@example.test')).toBeVisible()
  await settle()
  expect(messages).toEqual([])
})
