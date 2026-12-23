import { screen, waitFor } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { addressOf, ROUTES } from '@/test/addresses'
import { openApp } from '@/test/app'
import { startSample } from '@/test/sample'

// Every page is open in both modes, as once its endpoint has landed. Only the mode differs.
vi.mock('@/lib/features', async (original) => ({
  ...(await original<typeof import('@/lib/features')>()),
  shows: () => true,
}))

/** Every page whose source has a Print button or print styles, found by itself when added. */
const SOURCES = import.meta.glob<string>('/src/features/**/*Page.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const PRINTED = ROUTES.filter(({ page }) =>
  Object.entries(SOURCES).some(
    ([file, source]) => file.endsWith(`/${page.name}.tsx`) && /window\.print|print:/.test(source),
  ),
)

/** The lines that say "Sample data" and that print styles keep on the paper. */
const onPaper = () =>
  screen
    .queryAllByText('Sample data')
    .filter((line) => line.closest('[class*="print:hidden"]') === null)

/** The rule that repeats it in the margin of each sheet. */
const inMargin = () =>
  [...document.querySelectorAll('style')].filter(({ textContent }) =>
    /@page.*"Sample data"/.test(textContent),
  )

async function open(route: (typeof ROUTES)[number], mode: 'demo' | 'production') {
  const { store } = startSample('administrator', mode)
  openApp(addressOf(route, store))
  await screen.findByRole('heading', { level: 1 })
  await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())
  expect(screen.getByRole('button', { name: 'Print' })).toBeVisible()
}

test('finds the pages that are printed', () => {
  expect(PRINTED.map(({ path }) => path)).toEqual(
    expect.arrayContaining(['/schedule/print', '/schedule/attendance']),
  )
})

describe.each(PRINTED.map((route) => [route.path, route] as const))('%s', (_, route) => {
  test('says "Sample data" on the paper in sample mode', async () => {
    await open(route, 'demo')

    expect(onPaper()).toHaveLength(1)
    // Off the screen, where the top bar already says it.
    expect(onPaper()[0]).toHaveClass('hidden', 'print:block')
    expect(inMargin()).toHaveLength(1)
  })

  test('says nothing of it in the normal app', async () => {
    await open(route, 'production')

    expect(screen.queryByText('Sample data')).not.toBeInTheDocument()
    expect(inMargin()).toHaveLength(0)
  })
})
