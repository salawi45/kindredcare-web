import { vi } from 'vitest'
import { createSampleApi } from '@/sample'

/** A Wednesday in the middle of a month, at noon in both houses. */
export const NOW = new Date('2027-01-20T17:00:00Z')

/** Runs the app on the invented data, at a fixed moment. */
export function startSample(role: 'administrator' | 'agent' = 'administrator', mode = 'demo') {
  // Only the date: everything that waits still runs on real timers.
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  vi.stubEnv('MODE', mode)
  const api = createSampleApi()
  const { store } = api
  const answers: { path: string; text: string }[] = []

  if (role === 'agent') void api.fetch('/api/login', login('agent@example.test'))
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    const response = await api.fetch(path, init)
    answers.push({ path, text: await response.clone().text() })
    return response
  })

  return { api, store, answers }
}

function login(email: string): RequestInit {
  return { method: 'POST', body: JSON.stringify({ email, password: 'any' }) }
}
