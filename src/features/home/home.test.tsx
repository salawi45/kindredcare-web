import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { HOUSE_1, roomId } from '@/sample/seed/houses'
import { goTo, openApp } from '@/test/app'
import { startSample } from '@/test/sample'

const card = async (name: string) => within(await screen.findByRole('region', { name }))

test('Home shows what expires to administrators only', async () => {
  const { answers } = startSample('agent')
  openApp('/home')
  await card('House II')
  await card('Active staff with no position')

  expect(
    screen.queryByRole('region', { name: 'Expires in the next 90 days' }),
  ).not.toBeInTheDocument()
  const dashboard = answers.find(({ path }) => path === '/api/dashboard')!
  expect(JSON.parse(dashboard.text)).toMatchObject({ expiring: null })
})

test('Home has one free bed less once someone moved in', async () => {
  const { api, store } = startSample()
  openApp('/home')
  expect(await screen.findByText('1 bed: Room 7')).toBeVisible()

  const send = (path: string, body: object) =>
    api.fetch(path, { method: 'POST', body: JSON.stringify(body) })
  await send('/api/residents', {
    firstName: 'Agnes',
    lastName: 'Fabricated',
    dateOfBirth: '1940-02-03',
  })
  const { id } = store.residents.find(({ firstName }) => firstName === 'Agnes')!
  const startedOn = '2027-01-20'
  await send(`/api/residents/${id}/stays`, {
    facilityId: HOUSE_1,
    kind: 'long_term',
    admittedOn: startedOn,
  })
  const stay = store.stays.find(({ residentId }) => residentId === id)!
  await send(`/api/residents/${id}/stays/${stay.id}/rooms`, {
    roomId: roomId(1, 7),
    bed: 1,
    startedOn,
  })
  goTo('/schedule')
  await screen.findByRole('heading', { level: 1, name: 'Schedule' })
  goTo('/home')

  expect(await screen.findByText('No bed is free.')).toBeVisible()
})
