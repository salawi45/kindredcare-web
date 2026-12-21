import { screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { residentId } from '@/sample/seed/residents'
import { fill, openApp } from '@/test/app'
import { startSample } from '@/test/sample'

/** The sample's one day is Wednesday, January 20, 2027. */
const button = (name: string) => screen.getByRole('button', { name })
const card = async (name: string) => within(await screen.findByRole('region', { name }))

describe('a hospital stay', () => {
  test('keeps the room, and asks for an assessment within 48 hours of the return', async () => {
    startSample()
    // At the hospital since two days ago.
    const user = openApp(`/residents/${residentId(9)}`)
    expect(await screen.findByText('At the hospital')).toBeVisible()
    expect(await (await card('Stay and room')).findByText('House II, Room 2, bed 1')).toBeVisible()
    const due = await card('What is due')
    expect(due.queryByText('Assessment after a hospital stay')).not.toBeInTheDocument()

    await user.click(await screen.findByRole('link', { name: /^Record the return/ }))
    await screen.findByLabelText('Back on')
    await user.click(button('Save'))

    const dueNow = await card('What is due')
    expect(await dueNow.findByText('Assessment after a hospital stay')).toBeVisible()
    expect(dueNow.getByText('Due Jan 22, 2027')).toBeVisible()
    expect(screen.queryByText('At the hospital')).not.toBeInTheDocument()
    expect(await (await card('Stay and room')).findByText('House II, Room 2, bed 1')).toBeVisible()
  })

  test('cannot end before it began', async () => {
    const { store } = startSample()
    const user = openApp(`/residents/${residentId(9)}`)
    await user.click(await screen.findByRole('link', { name: /^Record the return/ }))
    await screen.findByLabelText('Back on')
    fill('Back on', '2027-01-02')
    await user.click(button('Save'))

    expect(await screen.findByText('They cannot be back before they left.')).toBeVisible()
    expect(store.hospitalStays[0].returnedOn).toBeNull()
  })
})

describe('an assessment', () => {
  test('keeps the outcomes, and has no box for anything else', async () => {
    startSample('agent')
    const user = openApp(`/residents/${residentId(1)}/assessments/new`)
    await user.selectOptions(await screen.findByLabelText('Kind'), 'Six-month review')
    fill('Done by', screen.getByRole<HTMLOptionElement>('option', { name: 'Priya Example' }).value)
    for (const name of ['Level 2', 'Not needed', 'Given by staff', 'They decide some things']) {
      await user.click(screen.getByRole('radio', { name }))
    }
    expect(screen.queryAllByRole('textbox')).toEqual([])
    await user.click(button('Save'))

    await screen.findByRole('heading', { level: 1, name: 'Six-month review' })
    for (const text of ['Level 2', 'Not needed', 'Given by staff', 'They decide some things']) {
      expect(await screen.findByText(text)).toBeVisible()
    }
  })

  test('says what is missing', async () => {
    const { store } = startSample()
    const before = store.assessments.length
    const user = openApp(`/residents/${residentId(1)}/assessments/new`)
    await user.click(await screen.findByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Choose who did it.')).toBeVisible()
    expect(screen.getByText('Choose a level.')).toBeVisible()
    expect(store.assessments).toHaveLength(before)
  })
})
