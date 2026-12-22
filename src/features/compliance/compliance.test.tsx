import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { entriesUntil, stateOf } from '@/sample/obligations'
import { HOUSE_1 } from '@/sample/seed/houses'
import { requirementId } from '@/sample/seed/requirements'
import { CPR, staffId } from '@/sample/seed/staff'
import type { Store } from '@/sample/store'
import { entryId } from '@/sample/views'
import { fill, goTo, openApp } from '@/test/app'
import { startSample } from '@/test/sample'

/** The sample's one day is Wednesday, January 20, 2027. */
const TODAY = '2027-01-20'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const card = async (name: string) => within(await screen.findByRole('region', { name }))

/** The address of an entry of House I, by its item and the last day of its period. */
function addressOfEntry(store: Store, item: string, dueOn: string): string {
  const entry = entriesUntil(store, dueOn, TODAY).find(
    (row) =>
      row.requirement.id === requirementId(item) &&
      row.dueOn === dueOn &&
      row.facilityIds.includes(HOUSE_1),
  )

  return `/compliance/entries/${entryId(entry!.key)}`
}

/** "12 of 24 items done", as Home shows it for House I. */
async function countOnHome(): Promise<[number, number]> {
  goTo('/home')
  const house = await card('House I')
  const [, done, total] = /(\d+) of (\d+) items done/.exec(
    (await house.findByText(/items done/)).textContent,
  )!

  return [Number(done), Number(total)]
}

describe('an entry', () => {
  test('marked done leaves the next month open, and adds one to the count on Home', async () => {
    const { store } = startSample()
    const user = openApp('/home')
    const [done, total] = await countOnHome()

    goTo(addressOfEntry(store, 'Attendance', '2027-01-31'))
    await heading('Attendance, January 2027')
    await user.click(await screen.findByRole('button', { name: 'Mark as done' }))
    await card('Done on January 20, 2027')

    goTo(addressOfEntry(store, 'Attendance', '2027-02-28'))
    await heading('Attendance, February 2027')
    expect(await screen.findByRole('button', { name: 'Mark as done' })).toBeVisible()
    expect(await countOnHome()).toEqual([done + 1, total])
  })

  test('is not done because a file was added', async () => {
    const { store } = startSample()
    const user = openApp('/home')
    const before = await countOnHome()

    goTo(addressOfEntry(store, 'Attendance', '2027-01-31'))
    expect((await card('Files')).getByText('No file attached')).toBeVisible()
    await user.click(screen.getByRole('link', { name: 'Add file' }))
    await screen.findByLabelText('What it is')
    const file = new File(['made-up content'], 'payroll.pdf', { type: 'application/pdf' })
    await user.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, file)
    await user.click(button('Add file'))

    await heading('Attendance, January 2027')
    expect((await card('Files')).getByText(/payroll\.pdf/)).toBeVisible()
    expect(button('Mark as done')).toBeVisible()
    expect(await countOnHome()).toEqual(before)
  })

  test('takes an inspection as its proof, and stays open', async () => {
    const { store } = startSample()
    const user = openApp(addressOfEntry(store, 'Smoke alarms tested', '2027-01-31'))
    await user.click(await screen.findByRole('button', { name: 'Use a logged inspection' }))
    const inspections = await screen.findByLabelText('Inspection')
    await user.selectOptions(inspections, within(inspections).getAllByRole('option')[1])
    await user.click(button('Use it'))

    expect((await card('Files')).getByText(/^Inspection: /)).toBeVisible()
    expect(button('Mark as done')).toBeVisible()
  })

  test('is open again when it is taken back, and the reason stays', async () => {
    const { store } = startSample()
    const user = openApp(addressOfEntry(store, 'Attendance', '2027-01-31'))
    await user.click(await screen.findByRole('button', { name: 'Mark as done' }))
    await user.click(await screen.findByRole('button', { name: 'Take this back' }))
    await user.selectOptions(await screen.findByLabelText('Reason'), 'The day was wrong')
    await user.click(button('Take it back'))

    expect(await screen.findByRole('button', { name: 'Mark as done' })).toBeVisible()
    expect(screen.getByText(/^The day was wrong\. admin@example\.test/)).toBeVisible()
  })

  test('about a medical paper shows an agent its dates only', async () => {
    const { store, answers } = startSample('agent')
    const done = entriesUntil(store, TODAY, TODAY).find(
      (row) => row.requirement.area === 'staff_health' && stateOf(row, TODAY) === 'done',
    )
    openApp(`/compliance/entries/${entryId(done!.key)}`)

    expect(await screen.findByText(/Only administrators open its files/)).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Files' })).not.toBeInTheDocument()
    expect(answers.map(({ text }) => text).join()).not.toMatch(/\.(pdf|jpg|docx)/)
  })
})

describe('an entry about a certificate', () => {
  /** Omar's CPR ran out nine days ago, and nothing newer is recorded. */
  const OMAR = staffId(7)

  function omarsCpr(store: Store): string {
    const entry = entriesUntil(store, TODAY, TODAY).find(
      (row) =>
        row.requirement.id === requirementId('CPR certificate') &&
        row.staffMemberId === OMAR &&
        row.doneOn === null,
    )

    return entryId(entry!.key)
  }

  test('cannot be marked done until a newer certificate is recorded', async () => {
    const { api, store } = startSample()
    const id = omarsCpr(store)
    openApp(`/compliance/entries/${id}`)

    const how = await card('How it gets done')
    expect(how.getByRole('link', { name: 'Open the staff record' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Mark as done' })).not.toBeInTheDocument()
    const refused = await api.fetch(`/api/obligations/${id}/completions`, {
      method: 'POST',
      body: JSON.stringify({ doneOn: TODAY }),
    })
    expect(refused.status).toBe(422)
  })

  test('stays open when a newer one is recorded, until a person marks it', async () => {
    const { api, store } = startSample()
    const id = omarsCpr(store)
    const user = openApp('/home')
    const [done, total] = await countOnHome()

    const recorded = await api.fetch(`/api/staff-members/${OMAR}/certifications`, {
      method: 'POST',
      body: JSON.stringify({
        certificationTypeId: CPR,
        issuedOn: '2027-01-15',
        expiresOn: '2029-01-15',
      }),
    })
    expect(recorded.status).toBe(201)
    expect(await countOnHome()).toEqual([done, total])

    goTo(`/compliance/entries/${id}`)
    expect(
      await screen.findByText(/A newer certificate is on the staff record: CPR .*, effective Jan 15, 2027\./),
    ).toBeVisible()
    expect(screen.getByLabelText('Day it was done')).toHaveValue('2027-01-15')
    await user.click(button('Mark as done'))
    await card('Done on January 15, 2027')

    expect(await countOnHome()).toEqual([done + 1, total])
  })
})

describe('the items', () => {
  test('say what is missing, then open their entries at once', async () => {
    const { store } = startSample()
    const user = openApp('/compliance/items/new')
    await user.click(await screen.findByRole('button', { name: 'Add item' }))
    expect(await screen.findByText('Enter a name.')).toBeVisible()
    expect(screen.getByText('Choose how often it is due.')).toBeVisible()

    fill('Name', 'Generator tested')
    fill('What is asked', 'The generator runs for ten minutes.')
    fill('Area', 'premises')
    fill('Applies to', 'facility')
    fill('How often it is due', 'month')
    await user.click(button('Add item'))

    await heading('Generator tested')
    expect(screen.getAllByText('Not validated yet')[0]).toBeVisible()
    const opened = entriesUntil(store, '2027-01-31', TODAY).filter(
      ({ requirement }) => requirement.name === 'Generator tested',
    )
    expect(opened.map(({ dueOn }) => dueOn)).toEqual(['2027-01-31', '2027-01-31'])
  })

  test('are a different set for each position', async () => {
    startSample()
    const user = openApp('/compliance/items')
    const position = await screen.findByLabelText('For')
    await user.selectOptions(position, 'CNA')
    expect(await screen.findByRole('link', { name: /^CPR certificate/ })).toBeVisible()
    await user.selectOptions(position, 'Marketing')

    await waitFor(() =>
      expect(screen.queryByRole('link', { name: /^CPR certificate/ })).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('link', { name: /^Background check/ })).toBeVisible()
  })
})

test('an inspection is logged without a verdict until the report arrives', async () => {
  startSample()
  const user = openApp('/compliance/inspections/new')
  await user.click(await screen.findByRole('button', { name: 'Log it' }))
  expect(await screen.findByText('Choose a location.')).toBeVisible()

  await user.click(screen.getByRole('radio', { name: 'House II' }))
  fill('What it was about', 'Water temperature')
  fill('Who came', 'County health office')
  await user.click(button('Log it'))

  await heading('Water temperature')
  expect(screen.getAllByText('No report yet')[0]).toBeVisible()
  expect(await screen.findByRole('link', { name: 'Add file' })).toBeVisible()
})
