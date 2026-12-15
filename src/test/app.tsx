import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import App from '@/App'

/** Opens the whole app at an address, as a person would. */
export function openApp(address = '/') {
  window.history.replaceState(null, '', address)
  render(<App />)
  return userEvent.setup({
    advanceTimers: (ms) => {
      if (vi.isFakeTimers()) vi.advanceTimersByTime(ms)
    },
  })
}

type User = ReturnType<typeof openApp>

export async function signIn(user: User, email = 'admin@example.test') {
  await user.type(await screen.findByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Password'), 'synthetic password 1')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

/** Lets time pass with timers running. Needs fake timers. */
export async function pass(minutes: number, seconds = 0) {
  await act(() => vi.advanceTimersByTimeAsync((minutes * 60 + seconds) * 1000))
}

/** Lets pending answers reach the app. */
export async function settle() {
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
}
