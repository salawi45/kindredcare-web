import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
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

/** Lets time pass with timers running. Needs fake timers. */
export async function pass(minutes: number, seconds = 0) {
  await act(() => vi.advanceTimersByTimeAsync((minutes * 60 + seconds) * 1000))
}

/** Lets pending answers reach the app. */
export async function settle() {
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
}
