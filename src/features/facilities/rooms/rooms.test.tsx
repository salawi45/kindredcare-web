import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import type { Account } from '@/api/authentication'
import type { Room } from '@/api/rooms'
import { json, lateAnswer, noConnection, violations } from '@/test/fakeApi'
import { openApp, tabTo } from '@/test/app'
import {
  house1,
  keepList,
  locationsApi,
  ONE,
  PAGE,
  room1,
  room2,
  room3,
  rooms,
} from '@/test/locations'
import { admin, agent } from '@/test/people'

const ROOMS = `${ONE}/rooms`
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const button = (name: string) => screen.getByRole('button', { name })

/** House 1 with its rooms kept by the fake API, so changes show in the list. */
function roomsApi(account: Account = admin) {
  const api = locationsApi(account)
  keepList<Room>(api, ROOMS, rooms, (body) => ({
    id: '00000000-0000-4000-8000-0000000000c9',
    name: String(body.name),
    beds: Number(body.beds ?? 1),
    active: true,
    createdAt: '2026-12-18T09:30:00Z',
  }))
  return { api, changes: (room: Room) => api.to(`PATCH ${ROOMS}/${room.id}`).map(({ body }) => body) }
}

async function roomsCard() {
  return screen.findByRole('region', { name: 'Rooms' })
}

/** Each row of a list as "title | detail". */
function rowsOf(list: HTMLElement) {
  return within(list)
    .getAllByRole('listitem')
    .map((row) => [...row.querySelectorAll('p')].map(({ textContent }) => textContent).join(' | '))
}

describe('the rooms of a location', () => {
  test.each([
    ['an admin', admin],
    ['an agent', agent],
  ])('%s sees them in the API order, active first, then the retired ones', async (_, account) => {
    locationsApi(account)
    openApp(PAGE)
    const card = await roomsCard()
    const active = await within(card).findByRole('list', { name: 'Rooms' })

    expect(rowsOf(active)).toEqual(['Room 1 | 1 bed', 'Room 3 | 2 beds', 'Room 10 | 1 bed'])
    expect(within(active).queryByText('Retired')).not.toBeInTheDocument()
    expect(within(card).getByRole('heading', { level: 3, name: 'Retired' })).toBeVisible()
    const retired = within(card).getByRole('list', { name: 'Retired' })
    expect(rowsOf(retired)).toEqual(['Room 2 | 2 beds'])
    expect(within(retired).getByText('Retired')).toBeVisible()
  })

  test('says so when there are none, without a count', async () => {
    locationsApi().on(`GET ${ROOMS}`, () => json(200, []))
    openApp(PAGE)
    const card = await roomsCard()

    expect(await within(card).findByText('No rooms yet.')).toBeVisible()
    expect(within(card).queryByText(/license is for/)).not.toBeInTheDocument()
    expect(within(card).queryByRole('list')).not.toBeInTheDocument()
  })

  test('counts the beds of active rooms only', async () => {
    locationsApi()
    openApp(PAGE)
    const card = await roomsCard()

    expect(
      await within(card).findByText('3 rooms, 4 beds. The license is for 8 beds.'),
    ).toBeVisible()
    expect(within(card).queryByRole('status')).not.toBeInTheDocument()
  })

  test.each([
    [3, 'These rooms have 4 beds, more than the 3 on the license.'],
    [4, null],
  ])('with %i licensed beds, the notice is %j', async (licensedBeds, notice) => {
    locationsApi().on(`GET ${ONE}`, () => json(200, { ...house1, licensedBeds }))
    openApp(PAGE)
    const card = await roomsCard()
    await within(card).findByText(`3 rooms, 4 beds. The license is for ${licensedBeds} beds.`)

    if (notice === null) {
      expect(within(card).queryByRole('status')).not.toBeInTheDocument()
    } else {
      expect(within(card).getByRole('status')).toHaveTextContent(notice)
    }
    // A fact, never a verdict (D-032), and nothing is held back.
    expect(card).not.toHaveTextContent(/complian|in order|not allowed/i)
    expect(within(card).getAllByRole('listitem')).toHaveLength(4)
  })

  test('says one room and one bed', async () => {
    const api = locationsApi()
    api.on(`GET ${ONE}`, () => json(200, { ...house1, licensedBeds: 1 }))
    api.on(`GET ${ROOMS}`, () => json(200, [room1]))
    openApp(PAGE)

    expect(
      await within(await roomsCard()).findByText('1 room, 1 bed. The license is for 1 bed.'),
    ).toBeVisible()
  })

  test('can be loaded again after a lost connection', async () => {
    const api = locationsApi()
    api.on(`GET ${ROOMS}`, noConnection)
    const user = openApp(PAGE)
    const card = await roomsCard()
    expect(await within(card).findByRole('alert')).toHaveTextContent("Can't reach KindredCare.")

    api.on(`GET ${ROOMS}`, () => json(200, rooms))
    await user.click(within(card).getByRole('button', { name: 'Try again' }))
    expect(await within(card).findByText('Room 10', { selector: 'p' })).toBeVisible()
  })
})

describe('adding a room', () => {
  test('with 1 bed, without touching the beds, then shows it in the list', async () => {
    const { api } = roomsApi()
    const user = openApp(PAGE)
    await user.click(await screen.findByRole('link', { name: 'Add room' }))
    await heading('Add a room to Synthetic House 1')

    expect(screen.getByRole('radio', { name: '1 bed' })).toBeChecked()
    await user.type(screen.getByLabelText('Name'), 'Room 11')
    await user.click(button('Save'))

    const card = await roomsCard()
    expect(window.location.pathname).toBe(PAGE)
    expect(await within(card).findByText('Room 11', { selector: 'p' })).toBeVisible()
    expect(api.to(`POST ${ROOMS}`).map(({ body }) => body)).toEqual([{ name: 'Room 11', beds: 1 }])
  })

  test('with 2 beds', async () => {
    const { api } = roomsApi()
    const user = openApp(`${PAGE}/rooms/new`)
    await user.type(await screen.findByLabelText('Name'), 'Room 12')
    await user.click(screen.getByRole('radio', { name: '2 beds' }))
    await user.click(button('Save'))

    const card = await roomsCard()
    expect(rowsOf(within(card).getByRole('list', { name: 'Rooms' }))).toContain('Room 12 | 2 beds')
    expect(api.to(`POST ${ROOMS}`).map(({ body }) => body)).toEqual([{ name: 'Room 12', beds: 2 }])
  })

  test("shows the API's message at its field and keeps what was chosen", async () => {
    const { api } = roomsApi()
    api.on(`POST ${ROOMS}`, () =>
      violations(['name', 'Another active room of this house has this name.']),
    )
    const user = openApp(`${PAGE}/rooms/new`)
    await user.type(await screen.findByLabelText('Name'), 'Room 1')
    await user.click(screen.getByRole('radio', { name: '2 beds' }))
    await user.click(button('Save'))

    const name = screen.getByLabelText('Name')
    await waitFor(() => expect(name).toHaveFocus())
    expect(name).toBeInvalid()
    expect(name).toHaveAccessibleDescription('Another active room of this house has this name.')
    expect(name).toHaveValue('Room 1')
    expect(screen.getByRole('radio', { name: '2 beds' })).toBeChecked()
    expect(window.location.pathname).toBe(`${PAGE}/rooms/new`)
  })

  test('asks for a name without sending anything', async () => {
    const { api } = roomsApi()
    const user = openApp(`${PAGE}/rooms/new`)
    await user.type(await screen.findByLabelText('Name'), '   ')
    await user.click(button('Save'))

    expect(screen.getByLabelText('Name')).toHaveFocus()
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Enter a name.')
    expect(api.to(`POST ${ROOMS}`)).toHaveLength(0)
  })

  test('pressing Save twice quickly sends one request', async () => {
    const { api } = roomsApi()
    const created = lateAnswer()
    api.on(`POST ${ROOMS}`, created.reply)
    const user = openApp(`${PAGE}/rooms/new`)
    await user.type(await screen.findByLabelText('Name'), 'Room 11')
    await user.click(button('Save'))
    await user.type(screen.getByLabelText('Name'), '{Enter}')

    expect(button('Saving…')).toHaveAttribute('aria-disabled', 'true')
    created.answer(json(201, { ...room1, name: 'Room 11' }))
    await roomsCard()
    expect(api.to(`POST ${ROOMS}`)).toHaveLength(1)
  })

  test('a lost location says so', async () => {
    locationsApi().on(`GET ${ONE}`, () => json(404, { error: 'Not Found.' }))
    openApp(`${PAGE}/rooms/new`)

    expect(await screen.findByRole('alert')).toHaveTextContent('This location was not found.')
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
  })
})

describe('editing a room', () => {
  async function openEdit(room = room1) {
    const { api, changes } = roomsApi()
    const user = openApp(PAGE)
    await user.click(await screen.findByRole('link', { name: `Edit ${room.name}` }))
    await heading(`Edit ${room.name}`)
    return { api, user, changes: () => changes(room) }
  }

  test('shows what it is and which location it belongs to', async () => {
    await openEdit()

    expect(screen.getByText('A room of Synthetic House 1')).toBeVisible()
    expect(screen.getByLabelText('Name')).toHaveValue('Room 1')
    expect(screen.getByRole('radio', { name: '1 bed' })).toBeChecked()
    expect(document.title).toBe('Edit room · KindredCare')
  })

  test('sends only the name when only the name changed', async () => {
    const { user, changes } = await openEdit()
    await user.type(screen.getByLabelText('Name'), 'A')
    await user.click(button('Save'))

    const card = await roomsCard()
    expect(await within(card).findByText('Room 1A', { selector: 'p' })).toBeVisible()
    expect(changes()).toEqual([{ name: 'Room 1A' }])
  })

  test('sends only the beds when only the beds changed', async () => {
    const { user, changes } = await openEdit()
    await user.click(screen.getByRole('radio', { name: '2 beds' }))
    await user.click(button('Save'))

    await roomsCard()
    expect(changes()).toEqual([{ beds: 2 }])
  })

  test('saving without a change sends nothing and goes back', async () => {
    const { api, user } = await openEdit()
    await user.click(button('Save'))

    await roomsCard()
    expect(window.location.pathname).toBe(PAGE)
    expect(api.sent.filter(({ method }) => method !== 'GET')).toEqual([])
  })

  test('an unknown room says so', async () => {
    roomsApi()
    openApp(`${PAGE}/rooms/00000000-0000-4000-8000-0000000000cf/edit`)

    expect(await screen.findByRole('alert')).toHaveTextContent('This room was not found.')
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retire' })).not.toBeInTheDocument()
  })

  test('can be loaded again after a lost connection', async () => {
    const { api } = roomsApi()
    api.on(`GET ${ROOMS}`, noConnection)
    const user = openApp(`${PAGE}/rooms/${room3.id}/edit`)
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach KindredCare.")

    api.on(`GET ${ROOMS}`, () => json(200, rooms))
    await user.click(button('Try again'))
    expect(await heading('Edit Room 3')).toBeVisible()
    expect(screen.getByRole('radio', { name: '2 beds' })).toBeChecked()
  })
})

describe('retiring and reactivating', () => {
  test('retiring asks first, then the room is under Retired', async () => {
    const { changes, api } = roomsApi()
    const user = openApp(`${PAGE}/rooms/${room1.id}/edit`)
    await user.click(await screen.findByRole('button', { name: 'Retire' }))
    let dialog = await screen.findByRole('alertdialog', { name: 'Retire Room 1?' })
    expect(dialog).toHaveAccessibleDescription(
      'It stays in the list with its history, and its name can be used again.',
    )

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(api.sent.filter(({ method }) => method !== 'GET')).toEqual([])

    await user.click(button('Retire'))
    dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Retire' }))

    const card = await roomsCard()
    const retired = await within(card).findByRole('list', { name: 'Retired' })
    expect(rowsOf(retired)).toEqual(['Room 1 | 1 bed', 'Room 2 | 2 beds'])
    expect(rowsOf(within(card).getByRole('list', { name: 'Rooms' }))).toEqual([
      'Room 3 | 2 beds',
      'Room 10 | 1 bed',
    ])
    expect(changes(room1)).toEqual([{ active: false }])
  })

  test('reactivating does not ask', async () => {
    const { changes } = roomsApi()
    const user = openApp(`${PAGE}/rooms/${room2.id}/edit`)
    await heading('Edit Room 2')
    expect(screen.getByText('Retired')).toBeVisible()
    await user.click(button('Reactivate'))

    const card = await roomsCard()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(within(card).queryByRole('list', { name: 'Retired' })).not.toBeInTheDocument()
    expect(rowsOf(within(card).getByRole('list', { name: 'Rooms' }))).toContain('Room 2 | 2 beds')
    expect(changes(room2)).toEqual([{ active: true }])
  })

  test("a refused reactivation shows the API's message and stays", async () => {
    const { api } = roomsApi()
    api.on(`PATCH ${ROOMS}/${room2.id}`, () =>
      violations(['active', 'Another active room of this house has this name.']),
    )
    const user = openApp(`${PAGE}/rooms/${room2.id}/edit`)
    await user.click(await screen.findByRole('button', { name: 'Reactivate' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Another active room of this house has this name.',
    )
    expect(window.location.pathname).toBe(`${PAGE}/rooms/${room2.id}/edit`)
  })

  test('a failure is shown in the question, which stays open', async () => {
    roomsApi().api.on(`PATCH ${ROOMS}/${room1.id}`, noConnection)
    const user = openApp(`${PAGE}/rooms/${room1.id}/edit`)
    await user.click(await screen.findByRole('button', { name: 'Retire' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Retire' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent("Can't reach KindredCare.")
  })
})

describe('an agent', () => {
  test('sees the rooms and nothing that changes them', async () => {
    const api = locationsApi(agent)
    openApp(PAGE)
    const card = await roomsCard()
    await within(card).findByText('Room 10', { selector: 'p' })
    const pattern = /add|edit|retire|reactivate/i

    expect(screen.queryByRole('button', { name: pattern })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: pattern })).not.toBeInTheDocument()
    expect(api.sent.every(({ method }) => method === 'GET')).toBe(true)
  })

  test.each([`${PAGE}/rooms/new`, `${PAGE}/rooms/${room1.id}/edit`])(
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

test('adding and retiring work with the keyboard alone', async () => {
  roomsApi()
  const user = openApp(PAGE)
  await roomsCard()

  await tabTo(user, 'Add room')
  await user.keyboard('{Enter}')
  await heading('Add a room to Synthetic House 1')
  await tabTo(user, 'Name')
  await user.keyboard('Room 11')
  await tabTo(user, '1 bed')
  await user.keyboard('{ArrowDown}')
  expect(screen.getByRole('radio', { name: '2 beds' })).toBeChecked()
  await tabTo(user, 'Save')
  await user.keyboard('{Enter}')

  const card = await roomsCard()
  await within(card).findByText('Room 11', { selector: 'p' })
  await tabTo(user, 'Edit Room 11')
  await user.keyboard('{Enter}')
  await heading('Edit Room 11')
  await tabTo(user, 'Retire')
  await user.keyboard('{Enter}')
  const dialog = await screen.findByRole('alertdialog')
  await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement))
  await tabTo(user, 'Retire')
  await user.keyboard('{Enter}')

  const retired = await within(await roomsCard()).findByRole('list', { name: 'Retired' })
  expect(rowsOf(retired)).toContain('Room 11 | 2 beds')
})
