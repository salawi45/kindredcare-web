import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'vitest'
import type { Account } from '@/api/authentication'
import type { Shift } from '@/api/shifts'
import { json, noConnection, violations } from '@/test/fakeApi'
import { openApp } from '@/test/app'
import {
  day,
  house1,
  keepList,
  locationsApi,
  mid,
  night,
  ONE,
  PAGE,
  shifts,
} from '@/test/locations'
import { admin, agent } from '@/test/people'

const SHIFTS = `${ONE}/shifts`
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const button = (name: string) => screen.getByRole('button', { name })

/** The fake API of the running test. */
let current: ReturnType<typeof locationsApi> | null = null

// No PATCH of a shift, in any test of this file, ever carries hours.
afterEach(() => {
  const patches = current?.sent.filter(({ method }) => method === 'PATCH') ?? []
  current = null
  for (const { body } of patches) {
    expect(body).not.toHaveProperty('startsAt')
    expect(body).not.toHaveProperty('endsAt')
  }
})

/** House 1 with its shifts kept by the fake API, so changes show in the list. */
function shiftsApi(account: Account = admin) {
  const api = locationsApi(account)
  current = api
  keepList<Shift>(api, SHIFTS, shifts, (body) => ({
    id: '00000000-0000-4000-8000-0000000000d9',
    name: String(body.name),
    startsAt: String(body.startsAt),
    endsAt: String(body.endsAt),
    endsNextDay: String(body.endsAt) < String(body.startsAt),
    peopleNeeded: Number(body.peopleNeeded ?? 2),
    active: true,
    createdAt: '2026-12-18T09:30:00Z',
  }))
  return {
    api,
    changes: (shift: Shift) => api.to(`PATCH ${SHIFTS}/${shift.id}`).map(({ body }) => body),
  }
}

async function shiftsCard() {
  return screen.findByRole('region', { name: 'Shifts' })
}

/** Each row of a list as "title | detail". */
function rowsOf(list: HTMLElement) {
  return within(list)
    .getAllByRole('listitem')
    .map((row) => [...row.querySelectorAll('p')].map(({ textContent }) => textContent).join(' | '))
}

describe('the shifts of a location', () => {
  test.each([
    ['an admin', admin],
    ['an agent', agent],
  ])('%s sees them in the API order, active first, then the retired ones', async (_, account) => {
    locationsApi(account)
    openApp(PAGE)
    const card = await shiftsCard()
    const active = await within(card).findByRole('list', { name: 'Shifts' })

    expect(rowsOf(active)).toEqual([
      'Day | 7:00 AM to 7:00 PM, 2 people needed',
      'Night | 7:00 PM to 7:00 AM the next day, 2 people needed',
    ])
    expect(within(active).queryByText('Retired')).not.toBeInTheDocument()
    expect(within(card).getByRole('heading', { level: 3, name: 'Retired' })).toBeVisible()
    const retired = within(card).getByRole('list', { name: 'Retired' })
    expect(rowsOf(retired)).toEqual(['Mid | 10:00 AM to 8:00 PM, 1 person needed'])
    expect(within(retired).getByText('Retired')).toBeVisible()
  })

  test('says so when there are none', async () => {
    locationsApi().on(`GET ${SHIFTS}`, () => json(200, []))
    openApp(PAGE)
    const card = await shiftsCard()

    expect(await within(card).findByText('No shifts yet.')).toBeVisible()
    expect(within(card).queryByRole('list')).not.toBeInTheDocument()
  })

  test('shows midnight and half past noon as the house has them', async () => {
    locationsApi().on(`GET ${SHIFTS}`, () =>
      json(200, [{ ...day, startsAt: '00:00', endsAt: '12:30' }]),
    )
    openApp(PAGE)
    const card = await shiftsCard()

    const active = await within(card).findByRole('list', { name: 'Shifts' })
    expect(rowsOf(active)).toEqual(['Day | 12:00 AM to 12:30 PM, 2 people needed'])
  })

  test('can be loaded again after a lost connection', async () => {
    const api = locationsApi()
    api.on(`GET ${SHIFTS}`, noConnection)
    const user = openApp(PAGE)
    const card = await shiftsCard()
    expect(await within(card).findByRole('alert')).toHaveTextContent("Can't reach KindredCare.")

    api.on(`GET ${SHIFTS}`, () => json(200, shifts))
    await user.click(within(card).getByRole('button', { name: 'Try again' }))
    expect(await within(card).findByText('Night', { selector: 'p' })).toBeVisible()
  })
})

describe('adding a shift', () => {
  test('sends the hours as HH:MM and 2 people unless changed, then shows it', async () => {
    const { api } = shiftsApi()
    const user = openApp(PAGE)
    await user.click(await screen.findByRole('link', { name: 'Add shift' }))
    await heading('Add a shift to Synthetic House 1')

    expect(screen.getByLabelText('People needed')).toHaveValue('2')
    await user.type(screen.getByLabelText('Name'), 'Evening')
    await user.type(screen.getByLabelText('Starts at'), '15:00')
    await user.type(screen.getByLabelText('Ends at'), '23:30')
    await user.click(button('Save'))

    const card = await shiftsCard()
    expect(window.location.pathname).toBe(PAGE)
    expect(rowsOf(await within(card).findByRole('list', { name: 'Shifts' }))).toContain(
      'Evening | 3:00 PM to 11:30 PM, 2 people needed',
    )
    expect(api.to(`POST ${SHIFTS}`).map(({ body }) => body)).toEqual([
      { name: 'Evening', startsAt: '15:00', endsAt: '23:30', peopleNeeded: 2 },
    ])
  })

  test('a night shift, with the people needed changed', async () => {
    const { api } = shiftsApi()
    const user = openApp(`${PAGE}/shifts/new`)
    await user.type(await screen.findByLabelText('Name'), 'Late night')
    await user.type(screen.getByLabelText('Starts at'), '23:00')
    await user.type(screen.getByLabelText('Ends at'), '07:00')
    await user.clear(screen.getByLabelText('People needed'))
    await user.type(screen.getByLabelText('People needed'), '3')
    await user.click(button('Save'))

    const card = await shiftsCard()
    expect(rowsOf(within(card).getByRole('list', { name: 'Shifts' }))).toContain(
      'Late night | 11:00 PM to 7:00 AM the next day, 3 people needed',
    )
    expect(api.to(`POST ${SHIFTS}`).map(({ body }) => body)).toEqual([
      { name: 'Late night', startsAt: '23:00', endsAt: '07:00', peopleNeeded: 3 },
    ])
  })

  test('says the hours never change afterwards', async () => {
    shiftsApi()
    openApp(`${PAGE}/shifts/new`)

    expect(await screen.findByLabelText('Starts at')).toHaveAccessibleDescription(
      "Local time at the location. The hours can't change once the shift is added.",
    )
    expect(screen.getByLabelText('Ends at')).toHaveAccessibleDescription(
      'Earlier than the start means the shift ends the next day.',
    )
  })

  test("shows the API's message at its field and keeps what was typed", async () => {
    const { api } = shiftsApi()
    api.on(`POST ${SHIFTS}`, () =>
      violations(
        ['endsAt', "A shift can't start and end at the same time."],
        ['name', 'Another active shift of this house has this name.'],
      ),
    )
    const user = openApp(`${PAGE}/shifts/new`)
    await user.type(await screen.findByLabelText('Name'), 'Day')
    await user.type(screen.getByLabelText('Starts at'), '07:00')
    await user.type(screen.getByLabelText('Ends at'), '07:00')
    await user.click(button('Save'))

    const name = screen.getByLabelText('Name')
    await waitFor(() => expect(name).toHaveFocus())
    expect(name).toHaveAccessibleDescription('Another active shift of this house has this name.')
    expect(screen.getByLabelText('Ends at')).toBeInvalid()
    expect(screen.getByLabelText('Ends at')).toHaveAccessibleDescription(
      "A shift can't start and end at the same time. " +
        'Earlier than the start means the shift ends the next day.',
    )
    expect(screen.getByLabelText('Starts at')).toBeValid()
    expect(name).toHaveValue('Day')
    expect(screen.getByLabelText('Starts at')).toHaveValue('07:00')
    expect(screen.getByLabelText('Ends at')).toHaveValue('07:00')
    expect(screen.getByLabelText('People needed')).toHaveValue('2')
  })

  test('asks for what is missing without sending anything', async () => {
    const { api } = shiftsApi()
    const user = openApp(`${PAGE}/shifts/new`)
    await user.type(await screen.findByLabelText('People needed'), '1')
    await user.click(button('Save'))

    expect(screen.getByLabelText('Name')).toHaveFocus()
    expect(screen.getByLabelText('Starts at')).toHaveAccessibleDescription(
      /^Enter the time the shift starts\./,
    )
    expect(screen.getByLabelText('Ends at')).toHaveAccessibleDescription(
      /^Enter the time the shift ends\./,
    )
    expect(screen.getByLabelText('People needed')).toHaveAccessibleDescription(
      'Enter the number of people needed, from 1 to 20. From 1 to 20.',
    )
    expect(api.to(`POST ${SHIFTS}`)).toHaveLength(0)
  })
})

describe('editing a shift', () => {
  async function openEdit(shift = day) {
    const { api, changes } = shiftsApi()
    const user = openApp(PAGE)
    await user.click(await screen.findByRole('link', { name: `Edit ${shift.name}` }))
    await heading(`Edit ${shift.name}`)
    return { api, user, changes: () => changes(shift) }
  }

  test('shows the hours as text, with no way to change them', async () => {
    await openEdit(night)

    expect(screen.getByText('A shift of Synthetic House 1')).toBeVisible()
    expect(screen.getByText('7:00 PM to 7:00 AM the next day')).toBeVisible()
    expect(
      screen.getByText(
        "The hours of a shift can't change. To change them, retire this shift and add a new one.",
      ),
    ).toBeVisible()
    expect(document.querySelector('input[type="time"]')).toBeNull()
    expect(screen.queryByLabelText(/Starts|Ends/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Night')
    expect(screen.getByLabelText('People needed')).toHaveValue('2')
    expect(document.title).toBe('Edit shift · KindredCare')
  })

  test('sends only the name when only the name changed', async () => {
    const { user, changes } = await openEdit()
    await user.type(screen.getByLabelText('Name'), ' shift')
    await user.click(button('Save'))

    const card = await shiftsCard()
    expect(await within(card).findByText('Day shift', { selector: 'p' })).toBeVisible()
    expect(changes()).toEqual([{ name: 'Day shift' }])
  })

  test('sends only the people needed when only they changed', async () => {
    const { user, changes } = await openEdit()
    await user.clear(screen.getByLabelText('People needed'))
    await user.type(screen.getByLabelText('People needed'), '1')
    await user.click(button('Save'))

    const card = await shiftsCard()
    const active = await within(card).findByRole('list', { name: 'Shifts' })
    expect(rowsOf(active)[0]).toBe('Day | 7:00 AM to 7:00 PM, 1 person needed')
    expect(changes()).toEqual([{ peopleNeeded: 1 }])
  })

  test('saving without a change sends nothing and goes back', async () => {
    const { api, user } = await openEdit()
    await user.click(button('Save'))

    await shiftsCard()
    expect(window.location.pathname).toBe(PAGE)
    expect(api.sent.filter(({ method }) => method !== 'GET')).toEqual([])
  })

  test("shows the API's message at its field and keeps what was typed", async () => {
    const { api, user } = await openEdit()
    api.on(`PATCH ${SHIFTS}/${day.id}`, () =>
      violations(['name', 'Another active shift of this house has this name.']),
    )
    await user.clear(screen.getByLabelText('Name'))
    await user.type(screen.getByLabelText('Name'), 'Night')
    await user.click(button('Save'))

    const name = screen.getByLabelText('Name')
    await waitFor(() => expect(name).toHaveFocus())
    expect(name).toHaveAccessibleDescription('Another active shift of this house has this name.')
    expect(name).toHaveValue('Night')
  })

  test('an unknown shift says so', async () => {
    shiftsApi()
    openApp(`${PAGE}/shifts/00000000-0000-4000-8000-0000000000df/edit`)

    expect(await screen.findByRole('alert')).toHaveTextContent('This shift was not found.')
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
  })

  test('can be loaded again after a lost connection', async () => {
    const { api } = shiftsApi()
    api.on(`GET ${ONE}`, noConnection)
    const user = openApp(`${PAGE}/shifts/${night.id}/edit`)
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach KindredCare.")

    api.on(`GET ${ONE}`, () => json(200, house1))
    await user.click(button('Try again'))
    expect(await heading('Edit Night')).toBeVisible()
  })
})

describe('retiring and reactivating', () => {
  test('retiring asks first, then the shift is under Retired', async () => {
    const { api, changes } = shiftsApi()
    const user = openApp(`${PAGE}/shifts/${day.id}/edit`)
    await user.click(await screen.findByRole('button', { name: 'Retire' }))
    let dialog = await screen.findByRole('alertdialog', { name: 'Retire Day?' })
    expect(dialog).toHaveAccessibleDescription(
      'It stays in the list with its history, and its name can be used again.',
    )

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(api.sent.filter(({ method }) => method !== 'GET')).toEqual([])

    await user.click(button('Retire'))
    dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Retire' }))

    const card = await shiftsCard()
    const retired = await within(card).findByRole('list', { name: 'Retired' })
    expect(rowsOf(retired).map((row) => row.split(' | ')[0])).toEqual(['Day', 'Mid'])
    expect(changes(day)).toEqual([{ active: false }])
  })

  test('reactivating does not ask', async () => {
    const { changes } = shiftsApi()
    const user = openApp(`${PAGE}/shifts/${mid.id}/edit`)
    await heading('Edit Mid')
    expect(screen.getByText('Retired')).toBeVisible()
    await user.click(button('Reactivate'))

    const card = await shiftsCard()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(within(card).queryByRole('list', { name: 'Retired' })).not.toBeInTheDocument()
    expect(changes(mid)).toEqual([{ active: true }])
  })

  test("a refused reactivation shows the API's message and stays", async () => {
    const { api } = shiftsApi()
    api.on(`PATCH ${SHIFTS}/${mid.id}`, () =>
      violations(['active', 'Another active shift of this house has this name.']),
    )
    const user = openApp(`${PAGE}/shifts/${mid.id}/edit`)
    await user.click(await screen.findByRole('button', { name: 'Reactivate' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Another active shift of this house has this name.',
    )
    expect(window.location.pathname).toBe(`${PAGE}/shifts/${mid.id}/edit`)
  })
})

describe('an agent', () => {
  test('sees the shifts and nothing that changes them', async () => {
    const api = locationsApi(agent)
    openApp(PAGE)
    const card = await shiftsCard()
    await within(card).findByText('Night', { selector: 'p' })
    const pattern = /add|edit|retire|reactivate/i

    expect(screen.queryByRole('button', { name: pattern })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: pattern })).not.toBeInTheDocument()
    expect(api.sent.every(({ method }) => method === 'GET')).toBe(true)
  })

  test.each([`${PAGE}/shifts/new`, `${PAGE}/shifts/${day.id}/edit`])(
    'has no access to %s',
    async (address) => {
      const api = locationsApi(agent)
      openApp(address)

      expect(await screen.findByText("You don't have access to this page.")).toBeVisible()
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
      expect(api.sent.map(({ path }) => path)).toEqual(['/api/me'])
    },
  )
})
