import { screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import type { HouseStatuses, LicenseSummary } from '@/api/planned'
import { HOUSE_2 } from '@/sample/seed/houses'
import { fill, openApp } from '@/test/app'
import { startSample } from '@/test/sample'

/** The sample's one day is Wednesday, January 20, 2027, at noon. */
const HOUSE = `/locations/${HOUSE_2}`
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const card = async (name: string) => within(await screen.findByRole('region', { name }))

describe('licenses', () => {
  test('a renewal is a new line, and the old one stays', async () => {
    const { api } = startSample()
    const list = async () =>
      (await (await api.fetch(`/api/facilities/${HOUSE_2}/licenses`)).json()) as LicenseSummary[]
    const expired = (await list()).find(({ name }) => name === 'Food service permit')!
    const user = openApp(`${HOUSE}/licenses/new?renews=${expired.id}`)
    expect(await screen.findByLabelText('License or permit')).toHaveValue('Food service permit')
    fill('Effective (optional)', '2027-01-20')
    fill('Ends', '2027-01-10')
    await user.click(button('Save'))
    expect(await screen.findByText('It cannot end before it starts.')).toBeVisible()

    fill('Ends', '2028-01-20')
    await user.click(button('Save'))
    await heading('Food service permit')
    expect((await list()).filter(({ name }) => name === expired.name)).toMatchObject([
      { id: expired.id, replaced: true },
      { expiresOn: '2028-01-20', replaced: false },
    ])
  })

  test('the renewal is announced from its own day, before the end', async () => {
    startSample()
    openApp(HOUSE)

    const licenses = await card('Licenses and permits')
    expect(
      await licenses.findByRole('link', { name: /^State assisted living.*Start the renewal/ }),
    ).toBeVisible()
    expect(licenses.getByRole('link', { name: /^Food service permit.*Expired/ })).toBeVisible()
  })
})

describe('open or closed', () => {
  test('closing needs a reason, and opening none', async () => {
    const { api } = startSample()
    const user = openApp(`${HOUSE}/status/new`)
    await user.click(await screen.findByRole('radio', { name: 'Temporarily closed' }))
    await user.click(button('Save'))
    expect(await screen.findByText('Say why it closes.')).toBeVisible()

    fill('Reason', 'Made up: repairs.')
    await user.click(button('Save'))
    await heading('Temporarily closed')
    const answer = await api.fetch(`/api/facilities/${HOUSE_2}/statuses`)
    expect(((await answer.json()) as HouseStatuses).statuses[0]).toMatchObject({
      status: 'temporarily_closed',
      reason: 'Made up: repairs.',
      startedOn: '2027-01-20',
    })
  })
})

test('an agent reads both and changes neither', async () => {
  const { api } = startSample('agent')
  openApp(HOUSE)

  for (const name of ['Licenses and permits', 'Open or closed']) {
    const region = await card(name)
    expect((await region.findAllByRole('link')).length).toBeGreaterThan(0)
    expect(region.queryByRole('link', { name: /^(Add|Change)/ })).toBeNull()
  }
  for (const resource of ['licenses', 'statuses']) {
    const refused = await api.fetch(`/api/facilities/${HOUSE_2}/${resource}`, {
      method: 'POST',
      body: '{}',
    })
    expect(refused.status).toBe(403)
  }
})
