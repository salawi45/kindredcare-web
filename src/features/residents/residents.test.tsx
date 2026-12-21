import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { HOUSE_1, roomId } from '@/sample/seed/houses'
import { residentId, stayId } from '@/sample/seed/residents'
import { fill, openApp } from '@/test/app'
import { startSample } from '@/test/sample'

/** The sample's one day is Wednesday, January 20, 2027. The next Monday is the 25th. */
const MONDAY = '2027-01-25'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const card = async (name: string) => within(await screen.findByRole('region', { name }))
const post = (path: string, body: object) =>
  [path, { method: 'POST', body: JSON.stringify(body) }] as const

describe('adding a resident', () => {
  async function fillIn(user: ReturnType<typeof openApp>) {
    await screen.findByLabelText('First name')
    fill('First name', 'Agnes')
    fill('Last name', 'Fabricated')
    fill('Date of birth', '1940-02-03')
    await user.click(screen.getByRole('radio', { name: 'House I' }))
    const beds = await screen.findByLabelText('Free beds')
    await within(beds).findByRole('option', { name: 'Room 7' })
    await user.selectOptions(beds, 'Room 7')
  }

  test('gives them the bed, which is then no longer free', async () => {
    startSample()
    const user = openApp('/residents/new')
    await fillIn(user)
    fill('Note (optional)', 'Settled in by lunch.')
    await user.click(button('Add resident'))

    await heading('Agnes Fabricated')
    expect((await card('Stay and room')).getByText('House I, Room 7')).toBeVisible()
    expect((await card('Notes')).getByText('Settled in by lunch.')).toBeVisible()

    await user.click(screen.getByRole('link', { name: 'Residents' }))
    await user.click(await screen.findByRole('link', { name: 'Rooms and beds' }))
    const house = await card('House I')
    expect(house.getByText('8 beds, none free')).toBeVisible()
    expect(house.getByRole('link', { name: /Agnes Fabricated/ })).toBeVisible()
  })

  test('refuses a bed that someone took since the form opened, and adds nobody', async () => {
    const { api, store } = startSample()
    const user = openApp('/residents/new')
    await fillIn(user)
    const before = store.residents.length
    await api.fetch(
      ...post(`/api/residents/${residentId(1)}/stays/${stayId(1)}/rooms`, {
        roomId: roomId(1, 7),
        bed: 1,
        startedOn: '2027-01-20',
      }),
    )
    await user.click(button('Add resident'))

    expect(await screen.findByText('This bed is taken. Choose another one.')).toBeVisible()
    expect(store.residents).toHaveLength(before)
    // The bed the other person left is offered in its place.
    expect(await screen.findByRole('option', { name: 'Room 1' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Room 7' })).not.toBeInTheDocument()
  })

  test('says what is missing', async () => {
    const { store } = startSample()
    const before = store.residents.length
    const user = openApp('/residents/new')
    await screen.findByLabelText('First name')
    await user.click(button('Add resident'))

    expect(await screen.findByText('Enter a first name.')).toBeVisible()
    expect(screen.getByText('Choose a location.')).toBeVisible()
    expect(screen.getByText('Choose a room, or decide later.')).toBeVisible()
    expect(store.residents).toHaveLength(before)
  })
})

test('the API itself refuses a taken bed', async () => {
  const { api } = startSample()
  const response = await api.fetch(
    ...post(`/api/residents/${residentId(1)}/stays/${stayId(1)}/rooms`, {
      roomId: roomId(1, 3),
      bed: 1,
      startedOn: MONDAY,
    }),
  )

  expect(response.status).toBe(422)
  expect(await response.json()).toMatchObject({ violations: [{ field: 'roomId' }] })
})

test('a move from Monday keeps the room they have, with its dates', async () => {
  startSample()
  const user = openApp(`/residents/${residentId(1)}/room`)
  await screen.findByLabelText('First day in the new room')
  fill('First day in the new room', MONDAY)
  await screen.findByRole('option', { name: 'Room 7' })
  await user.selectOptions(screen.getByLabelText('Free beds'), 'Room 7')
  await user.click(button('Save'))

  const stay = await card('Stay and room')
  expect(await stay.findByText('House I, Room 1')).toBeVisible()
  expect(stay.getByText(/^In this room from .+ to Jan 25, 2027$/)).toBeVisible()
  expect(stay.getByText('Room 7 from Jan 25, 2027')).toBeVisible()

  // On that Monday the new room has them, and the old one is free.
  await user.click(screen.getByRole('link', { name: 'Residents' }))
  await user.click(await screen.findByRole('link', { name: 'Rooms and beds' }))
  await card('House I')
  for (let days = 0; days < 5; days++) await user.click(button('Next day'))
  await waitFor(async () => {
    const rooms = (await card('House I')).getAllByRole('listitem')
    const room = (name: string) => rooms.find((item) => item.textContent?.startsWith(name))
    expect(room('Room 7')).toHaveTextContent('Sample')
    expect(room('Room 1')).toHaveTextContent('Free')
  })
})

test('ending a stay needs a reason, frees the bed and keeps the person', async () => {
  const { store } = startSample()
  const user = openApp(`/residents/${residentId(4)}/stays/${stayId(4)}/end`)
  await user.click(await screen.findByRole('button', { name: 'End the stay' }))
  expect(await screen.findByText('Choose a reason.')).toBeVisible()
  await user.click(screen.getByRole('radio', { name: 'Transfer' }))
  await user.click(button('End the stay'))

  expect(await screen.findByText("They don't live here now.")).toBeVisible()
  const room = store.roomAssignments.find((row) => row.stayId === stayId(4))
  expect(room?.endedOn).toBe('2027-01-20')
})

test('a contact needs a phone number', async () => {
  startSample()
  const user = openApp(`/residents/${residentId(2)}/contacts/new`)
  await screen.findByLabelText('Name')
  fill('Name', 'Iris Fabricated')
  fill('Relationship', 'Friend')
  await user.click(button('Save'))
  expect(await screen.findByText('Enter a phone number.')).toBeVisible()
  fill('Phone', '555-0188')
  await user.click(button('Save'))

  await waitFor(async () => {
    const contacts = (await card('Contacts')).getAllByRole('listitem')
    expect(contacts[1]).toHaveTextContent('Iris Fabricated Friend555-0188')
  })
})

test('a note says what must not be in it, and can be removed but not changed', async () => {
  const { store } = startSample('agent')
  const user = openApp(`/residents/${residentId(2)}/notes/new`)
  const note = await screen.findByLabelText('Note')
  expect(note).toHaveAccessibleDescription(
    "Don't write a diagnosis, medication, vital signs, test results or ID numbers.",
  )
  await user.click(button('Save note'))
  expect(await screen.findByText('Write a note.')).toBeVisible()
  fill('Note', 'Card game at 3 PM.')
  await user.click(button('Save note'))

  const notes = await card('Notes')
  expect(await notes.findByText('Card game at 3 PM.')).toBeVisible()
  expect(notes.queryByRole('link', { name: /Edit/ })).not.toBeInTheDocument()
  await user.click(notes.getByRole('button', { name: 'Remove the note of Wed, Jan 20, 2027' }))
  await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
  await waitFor(() => expect(notes.queryByText('Card game at 3 PM.')).not.toBeInTheDocument())
  // Kept, only taken off the lists.
  expect(store.notes.find(({ body }) => body === 'Card game at 3 PM.')?.voided).toBe(true)
})

test('a file is added by its name only, and opens', async () => {
  const { answers, store } = startSample()
  const user = openApp(`/residents/${residentId(2)}/files/new`)
  await user.click(await screen.findByRole('button', { name: 'Add file' }))
  expect(await screen.findByText('Choose what the file is.')).toBeVisible()
  await user.selectOptions(screen.getByLabelText('What it is'), 'Service plan')
  const file = new File(['made-up content'], 'plan.pdf', { type: 'application/pdf' })
  await user.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, file)
  await user.click(button('Add file'))

  expect(await (await card('Files')).findByText(/plan\.pdf/)).toBeVisible()
  expect(JSON.stringify(store.documents) + JSON.stringify(answers)).not.toContain('made-up content')
})

test('the list is by house, and a name typed in the search stays out of the address', async () => {
  startSample()
  const user = openApp('/residents')
  await user.click(await screen.findByRole('radio', { name: 'House I' }))
  expect(window.location.search).toBe(`?house=${HOUSE_1}`)
  await user.type(screen.getByRole('searchbox'), 'addie')

  const main = within(screen.getByRole('main'))
  await waitFor(() => expect(main.getAllByRole('listitem')).toHaveLength(1))
  expect(main.getByRole('listitem')).toHaveTextContent('Room 1')
  expect(window.location.href).not.toMatch(/addie/i)
})
