import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { staffId } from '@/sample/seed/staff'
import { fill, openApp } from '@/test/app'
import { startSample } from '@/test/sample'

const OMAR = staffId(7)
/** The one whose login is the agent's. */
const LENA = staffId(6)
const HUGO = staffId(15)

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const card = async (name: string) => within(await screen.findByRole('region', { name }))

test('adding a staff member gives them a house and a position from the first day', async () => {
  startSample()
  const user = openApp('/staff/new')
  await user.click(await screen.findByRole('button', { name: 'Add staff member' }))
  expect(await screen.findByText('Enter a first name.')).toBeVisible()

  fill('First name', 'Iva')
  fill('Last name', 'Fabricated')
  await user.click(screen.getByRole('checkbox', { name: 'House II' }))
  await user.selectOptions(screen.getByLabelText('Position'), 'CNA')
  await user.click(button('Add staff member'))

  await heading('Iva Fabricated')
  expect((await card('Positions')).getByRole('listitem')).toHaveTextContent('CNA Since Jan 20, 2027')
  expect((await card('Locations')).getByRole('listitem')).toHaveTextContent('House II')
})

test('someone inactive is behind a filter, and clearly marked', async () => {
  startSample()
  const user = openApp('/staff')
  await screen.findByRole('link', { name: /Omar Specimen/ })
  expect(screen.queryByRole('link', { name: /Hugo Placeholder/ })).not.toBeInTheDocument()
  await user.click(screen.getByRole('radio', { name: 'Inactive' }))

  expect(await screen.findByRole('link', { name: /Hugo Placeholder.*Inactive/ })).toBeVisible()
})

test('an expired certificate shows its date and says nothing about the person', async () => {
  startSample('agent')
  openApp(`/staff/${OMAR}`)

  const certifications = await card('Certifications')
  expect(certifications.getByText(/^Expired on /)).toBeVisible()
  expect(certifications.getAllByText(/^Effective /).length).toBeGreaterThan(0)
})

test('an agent cannot make someone with a login inactive, and is told why', async () => {
  startSample('agent')
  openApp(`/staff/${LENA}/inactive`)

  expect(await screen.findByText(/has a login\. Making them inactive closes it/)).toBeVisible()
  expect(screen.queryByLabelText('Last day')).not.toBeInTheDocument()
})

test('an administrator records the last day and a final note, which closes the login', async () => {
  const { store } = startSample()
  const user = openApp(`/staff/${LENA}/inactive`)
  await screen.findByLabelText('Final note (optional)')
  fill('Final note (optional)', 'Went back to school.')
  await user.click(button('Make inactive'))

  expect(await (await card('Final note')).findByText('Went back to school.')).toBeVisible()
  expect(screen.getByText('Inactive')).toBeVisible()
  expect(store.users.find(({ email }) => email === 'agent@example.test')?.active).toBe(false)
})

test('an agent sees no trace of warnings, final notes or medical files', async () => {
  const { answers } = startSample('agent')
  openApp(`/staff/${HUGO}`)
  await heading('Hugo Placeholder')
  await card('Files')
  await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())

  expect(document.body).not.toHaveTextContent(/warning|probation|final note/i)
  expect(answers.map(({ path }) => path).join()).not.toMatch(/warnings|final-note/)
})

test('the API refuses an agent what is for administrators', async () => {
  const { api, store } = startSample('agent')
  const medical = store.documentTypes.find(({ name }) => name === 'TB screening')
  const file = store.documents.find(({ typeId }) => typeId === medical?.id)

  const status = async (path: string) => (await api.fetch(path)).status
  expect(await status(`/api/staff-members/${OMAR}/warnings`)).toBe(403)
  expect(await status(`/api/staff-members/${HUGO}/final-note`)).toBe(403)
  expect(await status(`/api/documents/${file?.id}`)).toBe(404)
  expect(await status(`/api/documents/${file?.id}/content`)).toBe(404)
})

test('a warning needs a date', async () => {
  startSample()
  const user = openApp(`/staff/${OMAR}/warnings/new`)
  await user.clear(await screen.findByLabelText('Date'))
  await user.click(button('Save'))
  expect(await screen.findByText('Enter a date.')).toBeVisible()
  fill('Date', '2027-01-18')
  await user.click(button('Save'))

  expect(await (await card('Warnings and probation')).findByText('Jan 18, 2027')).toBeVisible()
})

test('an administrator links a login to a staff member', async () => {
  const { store } = startSample()
  const user = openApp(`/staff/${OMAR}`)
  await heading('Omar Specimen')
  await user.click(screen.getByRole('link', { name: 'Link a login' }))
  const login = await screen.findByLabelText('Login')
  // The agent's login is Lena's, so it isn't offered.
  expect(within(login).queryByRole('option', { name: /^agent@/ })).not.toBeInTheDocument()
  await user.selectOptions(login, within(login).getByRole('option', { name: /^caregiver@/ }))
  await user.click(button('Save'))

  await heading('Omar Specimen')
  expect(await screen.findByText('caregiver@example.test')).toBeVisible()
  expect(store.staff.find(({ id }) => id === OMAR)?.accountId).toBe(
    store.users.find(({ email }) => email === 'caregiver@example.test')?.id,
  )
})

test('an agent is offered no login control', async () => {
  startSample('agent')
  openApp(`/staff/${LENA}`)
  await heading('Lena Invented')

  expect(screen.getByText('Has a login')).toBeVisible()
  expect(screen.queryByRole('link', { name: /login/i })).not.toBeInTheDocument()
})
