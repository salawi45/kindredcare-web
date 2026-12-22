import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { ShiftPlan } from '@/api/planned'
import { HOUSE_1, HOUSE_2, shiftId } from '@/sample/seed/houses'
import { residentId } from '@/sample/seed/residents'
import { staffId } from '@/sample/seed/staff'
import type { Store } from '@/sample/store'
import { goTo, openApp } from '@/test/app'
import { startSample } from '@/test/sample'

/** The sample day is Wednesday, January 20, 2027, at noon. */
const TODAY = '2027-01-20'
const TOMORROW = '2027-01-21'
const YESTERDAY = '2027-01-19'

const DAY_1 = shiftId(1, false)
const DAY_2 = shiftId(2, false)
const NIGHT_2 = shiftId(2, true)

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const card = async (name: string) => within(await screen.findByRole('region', { name }))
const week = () => screen.findByRole('table')

type User = ReturnType<typeof openApp>

/** Starts with nobody on any shift. */
function emptySchedule(store: Store) {
  store.shiftAssignments.length = 0
}

async function add(user: User, name: RegExp) {
  const field = await screen.findByLabelText('Staff member')
  await user.selectOptions(field, within(field).getByRole('option', { name }))
  await user.click(screen.getByRole('button', { name: 'Add' }))
}

const onShift = (name: string) =>
  screen.findByRole('button', { name: `Take off ${name}` })

test('someone cannot be on two shifts at the same hours, in either house', async () => {
  const { store } = startSample()
  emptySchedule(store)
  const user = openApp(`/schedule/${HOUSE_1}/${TOMORROW}/${DAY_1}`)
  await user.click(await screen.findByRole('button', { name: 'Add' }))
  expect(await screen.findByText('Choose a staff member.')).toBeVisible()
  await add(user, /^Marcus Fictional/)
  await onShift('Marcus Fictional')

  goTo(`/schedule/${HOUSE_2}/${TOMORROW}/${DAY_2}`)
  await screen.findByText(/^House II, Thursday/)
  await add(user, /^Marcus Fictional/)
  expect(
    await screen.findByText(
      'Marcus Fictional is already on Day at House I on Thursday, January 21, 2027, 7:00 AM to 7:00 PM.',
    ),
  ).toBeVisible()
  expect(screen.queryByRole('button', { name: /^Take off/ })).not.toBeInTheDocument()

  // The night starts when the day ends, so both are possible.
  goTo(`/schedule/${HOUSE_2}/${TOMORROW}/${NIGHT_2}`)
  await heading('Night shift')
  await add(user, /^Marcus Fictional/)
  expect(await onShift('Marcus Fictional')).toBeVisible()
  expect(screen.getByText('From House I')).toBeVisible()
})

test('someone inactive is never offered, and shows as a gap where they were planned', async () => {
  const { store } = startSample()
  emptySchedule(store)
  const HUGO = staffId(15)
  const planned = { shiftId: DAY_2, worksOn: TOMORROW, planned: true, worked: null }
  for (const staffMemberId of [HUGO, staffId(5)]) {
    store.shiftAssignments.push({
      ...planned,
      id: `on-${staffMemberId}`,
      staffMemberId,
      replacesId: null,
      residentIds: [],
      voided: false,
    })
  }
  openApp(`/schedule/${HOUSE_1}/${TOMORROW}/${DAY_1}`)
  const field = await screen.findByLabelText('Staff member')
  expect(within(field).getByRole('option', { name: /^Lena/ })).toBeInTheDocument()
  expect(within(field).queryByRole('option', { name: /^Hugo/ })).not.toBeInTheDocument()

  goTo(`/schedule?house=${HOUSE_2}`)
  const cell = await screen.findByRole('link', { name: /^Day, Thursday, January 21/ })
  expect(cell).toHaveTextContent('Hugo PlaceholderInactive')
  expect(cell).toHaveTextContent('1 of 2 planned')
})

test('who came instead shows on the week and on the attendance report', async () => {
  const { store } = startSample()
  const shift = store.shiftAssignments.filter(
    (row) => row.worksOn === YESTERDAY && row.shiftId === DAY_1,
  )
  shift.slice(1).forEach((row) => (row.voided = true))
  shift[0].staffMemberId = staffId(3)
  const user = openApp(`/schedule/${HOUSE_1}/${YESTERDAY}/${DAY_1}`)
  const worked = await screen.findByRole('radiogroup', { name: 'Did Marcus Fictional work?' })
  await user.click(within(worked).getByRole('radio', { name: 'Did not work' }))
  await user.click(
    await screen.findByRole('button', { name: 'Add a replacement for Marcus Fictional' }),
  )
  expect(screen.getByLabelText('Staff member')).toHaveFocus()
  await add(user, /^Lena Invented/)
  expect(await onShift('Lena Invented')).toBeVisible()
  expect(screen.getByText('Instead of Marcus Fictional')).toBeVisible()

  await user.click(screen.getByRole('link', { name: 'Back to the week' }))
  const cell = await screen.findByRole('link', { name: /^Day, Tuesday, January 19/ })
  expect(cell).toHaveTextContent('Marcus FictionalDid not work')
  expect(cell).toHaveTextContent('Lena InventedInstead of Marcus Fictional')

  await user.click(screen.getByRole('link', { name: 'Attendance report' }))
  await screen.findByRole('heading', { name: 'House I, January 2027' })
  const row = screen
    .getAllByRole('row')
    .find((line) => /^Tue 19Day/.test(line.textContent ?? ''))
  const cells = within(row!).getAllByRole('cell')
  expect(cells[0]).toHaveTextContent('Planned: Marcus Fictional')
  expect(cells[1]).toHaveTextContent('Worked: Lena Invented, instead of Marcus Fictional')
  expect(cells[2]).toHaveTextContent('Did not work: Marcus Fictional')
})

test('a shift that has not started cannot be marked as worked', async () => {
  startSample()
  openApp(`/schedule/${HOUSE_1}/${TOMORROW}/${DAY_1}`)
  await heading('Day shift')

  await card('People on this shift')
  expect(screen.queryByRole('radio', { name: 'Did not work' })).not.toBeInTheDocument()
})

test('a resident has one caregiver on a shift, and those without one are counted', async () => {
  startSample()
  const user = openApp(`/schedule/${HOUSE_1}/${TOMORROW}/${DAY_1}`)
  expect(await screen.findByText('1 resident with no caregiver')).toBeVisible()
  const residents = await card('Who looks after whom')
  await user.click(residents.getByRole('button', { name: 'Share out the others' }))

  await waitFor(() =>
    expect(screen.queryByText('1 resident with no caregiver')).not.toBeInTheDocument(),
  )
  const [first] = residents.getAllByRole('radiogroup')
  await user.click(within(first).getByRole('radio', { name: 'Nobody' }))
  expect(await screen.findByText('1 resident with no caregiver')).toBeVisible()
  expect(within(first).getAllByRole('radio', { checked: true })).toHaveLength(1)
})

test('someone at the hospital needs no caregiver, and is not counted without one', async () => {
  const { api } = startSample()
  const address = `/api/facilities/${HOUSE_2}/schedule/${TODAY}/${DAY_2}`
  openApp(`/schedule/${HOUSE_2}/${TODAY}/${DAY_2}`)
  const residents = await card('Who looks after whom')
  const away = (await residents.findByText('Leonard Madeup')).closest('li')!

  expect(within(away).getByText('At the hospital')).toBeVisible()
  expect(within(away).queryByRole('radiogroup')).not.toBeInTheDocument()
  const plan = (await (await api.fetch(address)).json()) as ShiftPlan
  const alone = plan.residents.filter(
    ({ atHospitalSince, shiftAssignmentId }) => !atHospitalSince && !shiftAssignmentId,
  )
  expect(plan.residentsWithoutCaregiver).toBe(alone.length)

  const caregiver = plan.people.find(({ givesCare }) => givesCare)!
  const given = await api.fetch(`${address}/residents`, {
    method: 'PATCH',
    body: JSON.stringify({
      residents: [{ residentId: residentId(9), shiftAssignmentId: caregiver.id }],
    }),
  })
  expect(given.status).toBe(422)
})

test('copying the week before adds its people, and names who was left out', async () => {
  const { store } = startSample()
  const before = store.shiftAssignments.filter(
    ({ worksOn, shiftId: id }) => worksOn === '2027-01-21' && id === NIGHT_2,
  )
  store.shiftAssignments = store.shiftAssignments.filter(
    ({ worksOn }) => worksOn < '2027-01-24' || worksOn > '2027-01-30',
  )
  before[0].staffMemberId = staffId(15)
  const user = openApp(`/schedule?house=${HOUSE_2}&day=2027-01-25`)
  await week()
  expect(screen.getAllByText('Nobody yet')).toHaveLength(14)
  await user.click(screen.getByRole('button', { name: 'Copy the week before' }))
  await user.click(await screen.findByRole('button', { name: 'Copy' }))

  expect(await screen.findByText(/shifts filled from the week before\./)).toBeVisible()
  expect(
    screen.getByText('Hugo Placeholder, Thu, Jan 28, Night: not employed that day'),
  ).toBeVisible()
  const day = await screen.findByRole('link', { name: /^Day, Monday, January 25/ })
  expect(day).not.toHaveTextContent('Nobody yet')
})

test('the page that is printed holds staff names, and no resident', async () => {
  const { store, answers } = startSample()
  openApp(`/schedule/print?house=${HOUSE_1}`)
  const sheet = await screen.findByRole('region', { name: 'The page that is printed' })
  expect(sheet).toHaveTextContent('House I, Jan 17 to 23, 2027')
  expect(sheet).toHaveTextContent('7:00 AM to 7:00 PM')
  expect(sheet).toHaveTextContent('Marcus Fictional')

  // Neither on the page nor in what it was made from.
  const received = answers.map(({ text }) => text).join()
  const staff = store.staff.map(({ lastName }) => lastName)
  for (const { id, firstName, lastName, preferredName } of store.residents) {
    for (const name of [`${firstName} ${lastName}`, preferredName && `${preferredName} ${lastName}`]) {
      if (name) expect(sheet).not.toHaveTextContent(name)
    }
    expect(received).not.toContain(id)
    if (!staff.includes(lastName)) expect(received).not.toContain(lastName)
  }
})
