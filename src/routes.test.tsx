import { screen, waitFor } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import contract from '@/api/schema.ts?raw'
import { addressOf, ROUTES } from '@/test/addresses'
import { openApp } from '@/test/app'
import { startSample } from '@/test/sample'

/**
 * The app as it is built. The sample API answers, only to have a person on each page; the
 * mode is the normal one, so nothing planned may show.
 */
const startNormalApp = () => startSample('administrator', 'production')

/** The paths of the generated contract, as patterns. */
const IN_CONTRACT = [...contract.matchAll(/^ {4}"(\/api\/[^"]+)": \{$/gm)].map(
  ([, path]) => new RegExp(`^${path.replaceAll(/\{\w+\}/g, '[^/]+')}$`),
)

const isPlanned = ROUTES.filter(({ feature }) => feature !== undefined)
const isBuilt = ROUTES.filter(({ feature }) => feature === undefined)
const cases = (routes: typeof ROUTES) => routes.map((route) => [route.path, route] as const)

describe('the normal app', () => {
  test.each(cases(isBuilt))('%s asks only for what is in the contract', async (_, route) => {
    const { store, answers } = startNormalApp()
    openApp(addressOf(route, store))
    const heading = await screen.findByRole('heading', { level: 1 })
    await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())

    expect(heading).not.toHaveTextContent('Page not found')
    expect(screen.queryByText('Sample data')).not.toBeInTheDocument()
    expect(IN_CONTRACT.length).toBeGreaterThan(20)
    const asked = answers.map(({ path }) => path.split('?')[0])
    expect(asked.filter((path) => !IN_CONTRACT.some((known) => known.test(path)))).toEqual([])
    // No link to a planned page either.
    const links = screen.queryAllByRole('link').map((link) => link.getAttribute('href') ?? '')
    const planned = isPlanned.map((item) => addressOf(item, store))
    expect(links.filter((href) => planned.includes(href.split('?')[0]))).toEqual([])
  })

  test.each([...isPlanned.map(({ path }) => path), '/home', '/schedule', '/compliance', '/records'])(
    '%s is not one of its pages',
    async (path) => {
      const { store } = startNormalApp()
      const route = isPlanned.find((item) => item.path === path)
      openApp(route ? addressOf(route, store) : path)

      // An address such as /residents/rooms is then read as a resident, who isn't there.
      await screen.findByText(/There is nothing at this address\.|was not found/)
      expect(screen.queryByText('Sample data')).not.toBeInTheDocument()
    },
  )
})
