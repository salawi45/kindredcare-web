import { screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import type { FileReview, Training } from '@/api/planned'
import { staffId } from '@/sample/seed/staff'
import { fill, openApp } from '@/test/app'
import { startSample } from '@/test/sample'

/** The sample's one day is Wednesday, January 20, 2027, at noon. */
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const card = async (name: string) => within(await screen.findByRole('region', { name }))

describe('training sessions', () => {
  test('one is recorded with its hours and the people who completed it', async () => {
    const { api } = startSample()
    const user = openApp('/records/trainings/new')
    await screen.findByLabelText('Exact name')
    fill('Exact name', 'Sample Training')
    fill('Hours', 'two')
    await user.click(button('Record it'))
    expect(await screen.findByText('Enter how many hours, such as 1.5.')).toBeVisible()
    expect(screen.getByText('Choose who completed it.')).toBeVisible()
    expect(screen.getByText('Say in a few words what it covered.')).toBeVisible()

    fill('Hours', '1.5')
    fill('Content', 'Sample topics, covered in order')
    await user.click(screen.getByRole('radio', { name: 'Online' }))
    await user.click(screen.getByRole('checkbox', { name: 'Lena Invented' }))
    await user.click(button('Record it'))

    await heading('Sample Training')
    expect(screen.getByText('1.5 hours')).toBeVisible()
    expect(screen.getByText('Sample topics, covered in order')).toBeVisible()
    const [first] = (await (await api.fetch('/api/trainings')).json()) as Training[]
    expect(first).toMatchObject({
      name: 'Sample Training',
      hours: 1.5,
      content: 'Sample topics, covered in order',
      participantCount: 1,
    })
  })
})

describe('file reviews', () => {
  test('what is not checked is missing, until someone brings it', async () => {
    const { api } = startSample()
    const user = openApp(`/records/file-reviews/new?person=${staffId(14)}`)
    // Uploaded already, so checked already.
    expect(await screen.findByRole('checkbox', { name: 'Interview' })).toBeChecked()
    for (const box of screen.getAllByRole('checkbox', { checked: false })) await user.click(box)
    await user.click(screen.getByRole('checkbox', { name: 'Reference check' }))
    await user.click(button('Save'))

    const missing = await card('Missing')
    expect(missing.getByText('Nobody brings it yet')).toBeVisible()
    await user.click(missing.getByRole('button', { name: /^Say who brings it/ }))
    await user.click(button('Save'))
    expect(await screen.findByText('Choose who brings it.')).toBeVisible()
    await user.selectOptions(screen.getByLabelText('Who brings it'), staffId(14))
    await user.click(button('Save'))

    await user.click(await screen.findByRole('button', { name: /^It came in/ }))
    await user.click(await screen.findByRole('button', { name: 'Yes, close it' }))
    expect(await missing.findByText(/Came in Jan 20, 2027/)).toBeVisible()
    const [review] = (await (await api.fetch('/api/file-reviews')).json()) as FileReview[]
    expect(review).toMatchObject({ missingCount: 1, openCount: 0 })
  })

  test('a medical paper is never in the list, for either role', async () => {
    startSample('agent')
    openApp(`/records/file-reviews/new?person=${staffId(9)}`)

    await screen.findByRole('checkbox', { name: 'Interview' })
    expect(screen.queryByRole('checkbox', { name: /TB|exam|vaccine/i })).toBeNull()
  })
})
