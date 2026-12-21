import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach, expect, vi } from 'vitest'

// The default of 1 second is too short on a busy machine.
configure({ asyncUtilTimeout: 3000 })

const CONSOLE_METHODS = ['log', 'info', 'warn', 'error', 'debug'] as const

// The app never writes to the console and never stores anything in the browser. Checked
// after every test, so each screen a test visits is covered.
beforeEach(() => {
  for (const method of CONSOLE_METHODS) {
    vi.spyOn(console, method)
  }
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()

  try {
    for (const method of CONSOLE_METHODS) {
      expect(console[method], `console.${method}`).not.toHaveBeenCalled()
    }
    expect(localStorage).toHaveLength(0)
    expect(sessionStorage).toHaveLength(0)
    expect(document.cookie).toBe('')
  } finally {
    vi.restoreAllMocks()
  }
})
