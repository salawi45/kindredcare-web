import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, vi } from 'vitest'
import App from '@/App'

/** Opens the whole app at an address, as a person would. */
export function openApp(address = '/') {
  window.history.replaceState(null, '', address)
  render(<App />)
  return setUpUser()
}

function setUpUser() {
  return userEvent.setup({
    advanceTimers: (ms) => {
      if (vi.isFakeTimers()) vi.advanceTimersByTime(ms)
    },
  })
}

/**
 * One of several tabs of the same browser: an app of its own, reached through `page`. They
 * share one document here, so never look for something in a tab with `screen`.
 */
export function openTab() {
  const { container } = render(<App />)
  return { container, page: within(container), user: setUpUser() }
}

/** Goes to another address in the same app, so what was changed is still there. */
export function goTo(address: string) {
  act(() => {
    window.history.pushState(null, '', address)
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
}

type User = ReturnType<typeof openApp>

export async function signIn(
  user: User,
  email = 'admin@example.test',
  page: Pick<typeof screen, 'findByLabelText' | 'getByLabelText' | 'getByRole'> = screen,
) {
  await user.type(await page.findByLabelText('Email'), email)
  await user.type(page.getByLabelText('Password'), 'synthetic password 1')
  await user.click(page.getByRole('button', { name: 'Sign in' }))
}

/**
 * Opens the account panel in the top bar. The panel is drawn at the end of the document,
 * outside the tab that opened it, so it is always looked for with `screen`.
 */
export async function openAccountPanel(
  user: User,
  page: Pick<typeof screen, 'findByRole'> = screen,
) {
  await user.click(await page.findByRole('button', { name: /^Your account/ }))
  return screen.findByRole('dialog', { name: 'Your account' })
}

/** Fills a field in one step. Typing key by key is slow, and only matters where it's tested. */
export function fill(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

/** Tabs to a control, checking that each one on the way has a name. */
export async function tabTo(user: User, name: string) {
  for (let presses = 0; presses < 40; presses++) {
    await user.tab()
    const control = document.activeElement as HTMLElement
    if (control === document.body) continue
    expect(control).toHaveAccessibleName()
    const found = [
      ...screen.queryAllByRole('button', { name }),
      ...screen.queryAllByRole('link', { name }),
      ...screen.queryAllByRole('radio', { name }),
      ...screen.queryAllByLabelText(name),
    ]
    if (found.includes(control)) return
  }
  throw new Error(`The keyboard cannot reach ${name}.`)
}

/** Lets time pass with timers running. Needs fake timers. */
export async function pass(minutes: number, seconds = 0) {
  await act(() => vi.advanceTimersByTimeAsync((minutes * 60 + seconds) * 1000))
}

/** Lets pending answers reach the app. */
export async function settle() {
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
}
