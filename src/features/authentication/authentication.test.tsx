import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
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
import { openAccountPanel, openApp, pass, settle, signIn } from '@/test/app'
import { admin, agent } from '@/test/people'

const CANNOT_REACH = "Can't reach KindredCare. Check the connection and try again."
const REFUSED =
  'Email or password not recognized. After several tries, wait a minute and try again.'
const SESSION_ENDED = 'Your session ended. Please sign in again.'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const signedInApi = () =>
  fakeApi({ 'GET /api/me': () => json(200, admin), 'GET /api/facilities': () => json(200, []) })

describe('opening the app', () => {
  test('shows neither the app nor sign-in until the API has answered', async () => {
    const me = lateAnswer()
    fakeApi({ 'GET /api/me': me.reply, 'GET /api/facilities': () => json(200, []) })
    openApp('/locations')
    await settle()

    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()

    me.answer(json(200, admin))
    const opened = await heading('Locations')
    await waitFor(() => expect(opened).toHaveFocus())
    expect(window.location.pathname).toBe('/locations')
  })

  test('without a session, shows sign-in and no message', async () => {
    fakeApi({ 'GET /api/me': notSignedIn })
    openApp('/locations')

    const opened = await heading('Sign in')
    await waitFor(() => expect(opened).toHaveFocus())
    expect(document.title).toBe('Sign in · KindredCare')
    expect(screen.queryByText(SESSION_ENDED)).not.toBeInTheDocument()
  })

  test.each([
    ['the network is down', noConnection],
    ['the proxy answers for an API that is down', () => new Response('', { status: 502 })],
  ])('says it cannot reach KindredCare when %s, and can retry', async (_, reply) => {
    const api = signedInApi()
    api.on('GET /api/me', reply)
    const user = openApp('/locations')

    expect(await screen.findByRole('alert')).toHaveTextContent(CANNOT_REACH)
    api.on('GET /api/me', () => json(200, admin))
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await heading('Locations')).toBeVisible()
  })

  test('an unexpected answer shows no technical detail', async () => {
    fakeApi({ 'GET /api/me': () => json(500, { error: 'Internal Server Error.' }) })
    openApp('/locations')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.',
    )
    expect(document.body).not.toHaveTextContent(/500|Internal|\/api/)
  })
})

describe('signing in', () => {
  test('sends the credentials with the cookie, then shows the app', async () => {
    const api = fakeApi({
      'GET /api/me': notSignedIn,
      'POST /api/login': () => json(200, agent),
      'GET /api/facilities': () => json(200, []),
    })
    const user = openApp('/locations')
    await signIn(user, ' agent@example.test ')

    expect(await heading('Locations')).toBeVisible()
    expect(screen.getByText('agent@example.test')).toBeVisible()
    expect(screen.getByText('(Agent)')).toBeVisible()
    const [{ body }] = api.to('POST /api/login')
    expect(body).toEqual({ email: 'agent@example.test', password: 'synthetic password 1' })
    for (const { path, init } of api.sent) {
      expect(path).toMatch(/^\/api\//)
      expect(init.credentials).toBe('include')
      expect(new Headers(init.headers).has('Authorization')).toBe(false)
    }
  })

  test('goes to the page first asked for', async () => {
    fakeApi({ 'GET /api/me': notSignedIn, 'POST /api/login': () => json(200, admin) })
    const user = openApp('/change-password')
    await signIn(user)

    expect(await heading('Change password')).toBeVisible()
  })

  test('when refused, keeps the email and clears the password', async () => {
    fakeApi({ 'GET /api/me': notSignedIn, 'POST /api/login': notSignedIn })
    const user = openApp('/locations')
    await signIn(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(REFUSED)
    expect(screen.getByLabelText('Email')).toHaveValue('admin@example.test')
    expect(screen.getByLabelText('Password')).toHaveValue('')
  })

  test('without a connection, can be tried again', async () => {
    const api = signedInApi()
    api.on('GET /api/me', notSignedIn)
    api.on('POST /api/login', noConnection)
    const user = openApp('/locations')
    await signIn(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(CANNOT_REACH)
    api.on('POST /api/login', () => json(200, admin))
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await heading('Locations')).toBeVisible()
  })

  test('the password can be shown and hidden, and password managers know the fields', async () => {
    fakeApi({ 'GET /api/me': notSignedIn })
    const user = openApp('/locations')
    const password = await screen.findByLabelText('Password')

    expect(screen.getByLabelText('Email')).toHaveAttribute('autocomplete', 'username')
    expect(password).toHaveAttribute('autocomplete', 'current-password')
    expect(password).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Show password' }))
    expect(password).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(password).toHaveAttribute('type', 'password')
  })
})

describe('a temporary password', () => {
  const temporary = { ...admin, mustChangePassword: true }

  test('allows only the password change and signing out, then continues to the app', async () => {
    const api = signedInApi()
    api.on('GET /api/me', () => json(200, temporary))
    api.on('POST /api/me/password', noContent)
    const user = openApp('/change-password')

    expect(await heading('Choose a new password')).toBeVisible()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeVisible()
    await user.type(screen.getByLabelText('Current password'), 'synthetic password 1')
    await user.type(screen.getByLabelText('New password'), 'synthetic password 2')
    await user.type(screen.getByLabelText('New password again'), 'synthetic password 2')
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await heading('Locations')).toBeVisible()
    expect(api.to('POST /api/me/password').map(({ body }) => body)).toEqual([
      { currentPassword: 'synthetic password 1', newPassword: 'synthetic password 2' },
    ])
    expect(api.to('POST /api/login')).toHaveLength(0)
  })

  test('is also noticed when any call says so', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const api = signedInApi()
    const user = openApp('/locations')
    await heading('Locations')
    api.on('GET /api/me', passwordChangeRequired)
    await pass(13, 1)
    await user.click(await screen.findByRole('button', { name: 'Stay signed in' }))

    expect(await heading('Choose a new password')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { hidden: true })).not.toBeInTheDocument()
  })
})

describe('changing your own password', () => {
  async function openForm() {
    const api = signedInApi()
    const user = openApp('/locations')
    await heading('Locations')
    const panel = await openAccountPanel(user)
    await user.click(within(panel).getByRole('link', { name: 'Change password' }))
    await heading('Change password')
    return { api, user }
  }

  test('checks the length and that both match, without asking the API', async () => {
    const { api, user } = await openForm()
    expect(screen.getByLabelText('New password')).toHaveAccessibleDescription(
      /At least 15 characters.*any characters.*data breach/,
    )
    await user.type(screen.getByLabelText('New password'), 'too short')
    await user.type(screen.getByLabelText('New password again'), 'different')
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(screen.getByLabelText('New password')).toHaveFocus()
    expect(screen.getByLabelText('New password')).toHaveAccessibleDescription(
      /The password must be at least 15 characters\./,
    )
    expect(screen.getByLabelText('New password again')).toHaveAccessibleDescription(
      'The two new passwords do not match.',
    )
    expect(api.to('POST /api/me/password')).toHaveLength(0)
  })

  test("shows the API's own message at the field, then confirms the change", async () => {
    const { api, user } = await openForm()
    api.on('POST /api/me/password', () =>
      violations(['currentPassword', 'The current password is not correct.']),
    )
    await user.type(screen.getByLabelText('Current password'), 'wrong')
    await user.type(screen.getByLabelText('New password'), 'synthetic password 2')
    await user.type(screen.getByLabelText('New password again'), 'synthetic password 2')
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    await waitFor(() => expect(screen.getByLabelText('Current password')).toHaveFocus())
    expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription(
      'The current password is not correct.',
    )
    expect(screen.getByLabelText('New password')).toHaveValue('synthetic password 2')

    api.on('POST /api/me/password', noContent)
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await heading('Locations')).toBeVisible()
    expect(screen.getByText('Your password was changed.')).toBeVisible()
  })
})

describe('signing out', () => {
  test.each([
    ['the API confirms it', noContent, null],
    ['the session was already over', notSignedIn, null],
    ['the API cannot be reached', noConnection, /couldn't be reached to finish signing out/],
  ])('shows sign-in when %s', async (_, reply, message) => {
    const api = signedInApi()
    api.on('POST /api/logout', reply)
    const user = openApp('/change-password')
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await heading('Sign in')).toBeVisible()
    expect(api.to('POST /api/logout')).toHaveLength(1)
    expect(document.body).not.toHaveTextContent('admin@example.test')
    expect(window.location.pathname).toBe('/')
    if (message) {
      expect(screen.getByRole('status')).toHaveTextContent(message)
    } else {
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    }
  })

  test('hides everything at once, and offers sign-in only once the API has answered', async () => {
    const api = signedInApi()
    const logout = lateAnswer()
    api.on('POST /api/logout', logout.reply)
    const user = openApp('/locations')
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(document.body).not.toHaveTextContent('admin@example.test')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    logout.answer(noContent())
    expect(await heading('Sign in')).toBeVisible()
  })
})

describe('automatic sign-out', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  test('asks at 13 minutes; staying restarts the count', async () => {
    const api = signedInApi()
    const user = openApp('/locations')
    await heading('Locations')

    await pass(12, 50)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await pass(0, 15)
    const dialog = await screen.findByRole('alertdialog', { name: 'Are you still there?' })
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Stay signed in' })).toHaveFocus(),
    )
    await user.keyboard('{Enter}')

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(api.to('GET /api/me')).toHaveLength(2)
    await pass(12, 50)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await pass(0, 15)
    expect(await screen.findByRole('alertdialog')).toBeVisible()
  })

  test('at 15 minutes shows sign-in, without calling logout', async () => {
    const api = signedInApi()
    openApp('/change-password')
    await heading('Change password')
    await pass(15)

    expect(await heading('Sign in')).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(SESSION_ENDED)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(document.body).not.toHaveTextContent('admin@example.test')
    expect(api.to('POST /api/logout')).toHaveLength(0)
    expect(window.location.pathname).toBe('/change-password')
  })

  test('counts from when the last answered call was sent, not from its answer', async () => {
    const me = lateAnswer()
    const api = signedInApi()
    api.on('GET /api/me', me.reply)
    openApp('/locations')
    await pass(0, 15)
    me.answer(json(200, { ...admin }))
    api.on('GET /api/facilities', noConnection)
    await heading('Locations')
    await pass(12, 46)

    expect(await screen.findByRole('alertdialog')).toBeVisible()
  })

  test('a failed attempt to stay says so and does not restart the count', async () => {
    const api = signedInApi()
    const user = openApp('/locations')
    await heading('Locations')
    await pass(13, 1)
    api.on('GET /api/me', noConnection)
    await user.click(await screen.findByRole('button', { name: 'Stay signed in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(CANNOT_REACH)
    await pass(2)
    expect(await heading('Sign in')).toBeVisible()
  })

  test('a password change called for by the answer to staying does not block the next question', async () => {
    const api = signedInApi()
    const user = openApp('/locations')
    await heading('Locations')
    await pass(13, 1)
    api.on('GET /api/me', passwordChangeRequired)
    api.on('POST /api/me/password', noContent)
    await user.click(await screen.findByRole('button', { name: 'Stay signed in' }))

    const title = await heading('Choose a new password')
    // At once, not at the next check a second later.
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await waitFor(() => expect(title).toHaveFocus())
    await user.type(screen.getByLabelText('Current password'), 'synthetic password 1')
    await user.type(screen.getByLabelText('New password'), 'synthetic password 2')
    await user.type(screen.getByLabelText('New password again'), 'synthetic password 2')
    await user.click(screen.getByRole('button', { name: 'Change password' }))
    await heading('Locations')

    api.on('GET /api/me', () => json(200, admin))
    const asked = api.to('GET /api/me').length
    await pass(12, 50)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await pass(0, 15)
    await user.click(await screen.findByRole('button', { name: 'Stay signed in' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(api.to('GET /api/me')).toHaveLength(asked + 1)
  })

  test('a session the API already ended shows sign-in with the message', async () => {
    const api = signedInApi()
    const user = openApp('/locations')
    await heading('Locations')
    await pass(13, 1)
    api.on('GET /api/me', notSignedIn)
    await user.click(await screen.findByRole('button', { name: 'Stay signed in' }))

    expect(await heading('Sign in')).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(SESSION_ENDED)
  })

  test('if another tab signed someone else in, their session replaces this one', async () => {
    const api = signedInApi()
    const user = openApp('/locations')
    await heading('Locations')
    await pass(13, 1)
    api.on('GET /api/me', () => json(200, agent))
    await user.click(await screen.findByRole('button', { name: 'Stay signed in' }))

    expect(await screen.findByText('agent@example.test')).toBeVisible()
    expect(document.body).not.toHaveTextContent('admin@example.test')
  })
})

test('a tablet that slept clears the screen as soon as it wakes', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const api = signedInApi()
  openApp('/locations')
  await heading('Locations')
  // It listens for the wake-up just after the first paint.
  await settle()
  vi.setSystemTime(Date.now() + 20 * 60 * 1000)
  act(() => {
    fireEvent(document, new Event('visibilitychange'))
  })

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sign in')
  expect(document.body).not.toHaveTextContent('admin@example.test')
  expect(api.to('POST /api/logout')).toHaveLength(0)
})

test('an unknown address says so and leads back', async () => {
  signedInApi()
  const user = openApp('/nothing-here')

  const page = await heading('Page not found')
  await waitFor(() => expect(page).toHaveFocus())
  await user.click(screen.getByRole('link', { name: 'Go to Locations' }))
  const next = await heading('Locations')
  await waitFor(() => expect(next).toHaveFocus())
})
