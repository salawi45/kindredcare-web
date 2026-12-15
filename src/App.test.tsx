import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from '@/App'

test('the app renders', () => {
  render(<App />)

  expect(screen.getByRole('heading', { level: 1, name: 'KindredCare' })).toBeVisible()
})
