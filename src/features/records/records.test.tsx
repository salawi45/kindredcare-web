import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import type { Obligation, ObligationSummary } from '@/api/planned'
import { momentForInput } from '@/lib/days'
import { HOUSE_1, HOUSE_2 } from '@/sample/seed/houses'
import { requirementId } from '@/sample/seed/requirements'
import { residentId } from '@/sample/seed/residents'
import { fill, openApp } from '@/test/app'
import { startSample } from '@/test/sample'

/** The sample's one day is Wednesday, January 20, 2027, at noon. */
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const card = async (name: string) => within(await screen.findByRole('region', { name }))

function chooseFile(name: string) {
  const file = new File(['made-up content'], name, { type: 'application/pdf' })

  return [document.querySelector<HTMLInputElement>('input[type=file]')!, file] as const
}

describe('drills', () => {
  test('one held on the day shift leaves the night shift owing its own', async () => {
    const { api } = startSample()
    const owed = async () => {
      const answer = await api.fetch(`/api/drills/owed?facilityId=${HOUSE_1}`)
      const entries = (await answer.json()) as ObligationSummary[]

      return entries.filter(({ requirement }) => requirement.name === 'Fire drill')
    }
    const [day] = await owed()
    expect((await owed()).map(({ subject }) => subject.shift?.name)).toEqual(['Day', 'Night'])

    const user = openApp(
      `/records/drills/new?house=${HOUSE_1}&shift=${day.subject.shift?.id}&kind=fire`,
    )
    await user.click(await screen.findByRole('checkbox', { name: 'Lena Invented' }))
    fill('Number of residents', '7')
    for (const label of ['Scenario', 'Steps taken', 'What worked', "What didn't", 'Improvements']) {
      fill(label, 'Made up.')
    }
    await screen.findByRole('option', { name: /^Day/ })
    await user.click(button('Record it'))

    await heading('Fire drill')
    expect((await owed()).map(({ subject }) => subject.shift?.name)).toEqual(['Night'])
    // It is recorded, and still a person's to mark done.
    expect((await card('Counts for')).getByText(/doesn't mark it done/)).toBeVisible()
    const entry = (await (await api.fetch(`/api/obligations/${day.id}`)).json()) as Obligation
    expect(entry).toMatchObject({ doneOn: null, drills: [{ kind: 'fire' }] })
  })

  test('a discussion needs its reason', async () => {
    const { store } = startSample()
    const before = store.drills.length
    const user = openApp('/records/drills/new')
    await user.click(await screen.findByRole('radio', { name: 'Discussion only' }))
    await user.click(button('Record it'))

    expect(await screen.findByText('Say why nobody was moved.')).toBeVisible()
    expect(screen.getByText('Choose who took part.')).toBeVisible()
    expect(screen.getByText('Enter how many residents there were.')).toBeVisible()
    expect(store.drills).toHaveLength(before)
  })
})

describe('incidents', () => {
  test('the report is due 24 hours after it was learned, until it is added', async () => {
    startSample()
    const user = openApp('/records/incidents/new')
    await user.click(await screen.findByRole('radio', { name: 'House II' }))
    fill('Kind', 'injury_or_fall')
    fill('When it happened', momentForInput(Date.now() - 6 * 3_600_000))
    fill('When it was learned', momentForInput(Date.now() - 4 * 3_600_000))
    // No box for the story.
    expect(screen.queryAllByRole('textbox')).toEqual([])
    await user.click(button('Record it'))

    await heading('Injury or fall')
    expect(await screen.findByText('Report due in 20 hours')).toBeVisible()
    expect(screen.getByText('The story stays in the uploaded report.')).toBeVisible()

    await user.click(screen.getByRole('link', { name: 'Add file' }))
    await screen.findByLabelText('What it is')
    await user.upload(...chooseFile('report.pdf'))
    await user.click(button('Add file'))
    expect(await screen.findByText('Report added', { selector: 'span' })).toBeVisible()
    expect(screen.queryByText(/Report due in/)).not.toBeInTheDocument()
  })

  test('cannot be learned before it happened', async () => {
    const { store } = startSample()
    const before = store.incidents.length
    const user = openApp('/records/incidents/new')
    await user.click(await screen.findByRole('radio', { name: 'House I' }))
    fill('Kind', 'missing')
    fill('When it happened', '2027-01-20T09:00')
    fill('When it was learned', '2027-01-20T08:00')
    await user.click(button('Record it'))

    expect(await screen.findByText('It cannot be learned before it happened.')).toBeVisible()
    expect(store.incidents).toHaveLength(before)
  })

  test('keeps who was told, and when', async () => {
    const { store } = startSample()
    const user = openApp(`/records/incidents/${store.incidents[0].id}`)
    await user.selectOptions(await screen.findByLabelText('Told'), 'Doctor')
    await user.click(button('Add'))

    const told = await card('Who was told')
    expect(await told.findByRole('button', { name: 'Remove Doctor' })).toBeVisible()
    expect(told.getByText('Jan 20, 2027, 12:00 PM')).toBeVisible()
  })
})

describe('a complaint', () => {
  test('has three steps, each with its own date', async () => {
    startSample()
    const user = openApp('/records/complaints/new')
    await user.click(await screen.findByRole('radio', { name: 'House I' }))
    await user.click(screen.getByRole('radio', { name: 'A family member' }))
    await user.click(button('Log it'))

    // Working days: the weekend doesn't count.
    const steps = await card('Steps')
    expect(steps.getByText('Due Jan 22, 2027')).toBeVisible()
    expect(steps.getAllByText('Due Jan 27, 2027')).toHaveLength(2)

    await user.click(steps.getByRole('button', { name: 'Mark done Answer' }))
    expect(screen.getByLabelText('Answer: the day it was done')).toHaveFocus()
    await user.click(button('Save'))
    expect(
      await (await card('Steps')).findByText('Done Jan 20, 2027 · Was due Jan 22, 2027'),
    ).toBeVisible()
    expect(steps.getByRole('button', { name: 'Mark done Investigation' })).toBeVisible()
  })

  test('says what is missing', async () => {
    const { store } = startSample()
    const before = store.complaints.length
    const user = openApp('/records/complaints/new')
    await user.click(await screen.findByRole('button', { name: 'Log it' }))

    expect(await screen.findByText('Choose who complained.')).toBeVisible()
    expect(store.complaints).toHaveLength(before)
  })
})

describe('the inspector pack', () => {
  const today = '2027-01-20'
  const filesOf = (scope: string, id: string, from = '2026-01-20') =>
    `/api/evidence-files?${new URLSearchParams({ scope, id, from, to: today })}`

  test('lists the files of a location, and downloads them', async () => {
    startSample()
    const saved = vi.fn(() => 'blob:made-up')
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: saved, revokeObjectURL: vi.fn() }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const user = openApp('/records/inspector-pack')
    await user.selectOptions(await screen.findByLabelText('Location'), 'House II')

    expect(await screen.findByText(/^\d+ files would go in$/)).toBeVisible()
    await user.click(button('Download the pack'))
    expect(await screen.findByText(/The pack is downloaded/)).toBeVisible()
    expect(saved).toHaveBeenCalledOnce()
  })

  test('holds only what was asked for, and never a warning', async () => {
    const { api, store } = startSample()
    const get = async (path: string) =>
      (await (await api.fetch(path)).json()) as { about: string; document: { id: string } }[]
    const house = await get(filesOf('facility', HOUSE_1))
    const other = new Set(
      (await get(filesOf('facility', HOUSE_2))).map(({ document }) => document.id),
    )
    const drills = await get(filesOf('requirement', requirementId('Fire drill')))
    const person = await get(filesOf('resident', residentId(1), '2020-01-01'))

    expect(house.length).toBeGreaterThan(20)
    expect(drills.length).toBeGreaterThan(0)
    expect(drills.every(({ about }) => about.startsWith('Drill of'))).toBe(true)
    expect(person.length).toBeGreaterThan(2)
    expect(person.some(({ document }) => other.has(document.id))).toBe(false)
    const warnings = store.documents
      .filter(({ owner }) => /^(warning|final)/.test(owner))
      .map(({ id }) => id)
    expect(house.filter(({ document }) => warnings.includes(document.id))).toEqual([])
  })

  test('is for administrators only', async () => {
    const { api } = startSample('agent')
    openApp('/records')
    await heading('Records')
    await waitFor(() => expect(screen.getByRole('link', { name: /^Drills/ })).toBeVisible())
    expect(screen.queryByText('Inspector pack')).not.toBeInTheDocument()
    expect((await api.fetch(filesOf('facility', HOUSE_1))).status).toBe(403)
  })
})
