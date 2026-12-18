import { describe, expect, test } from 'vitest'
import type { Shift } from '@/api/shifts'
import { clockTime, hoursOf, peopleNeededOf } from '@/features/facilities/shifts/hours'

const day: Shift = {
  id: '00000000-0000-4000-8000-0000000000d1',
  name: 'Synthetic Day',
  startsAt: '07:00',
  endsAt: '19:00',
  endsNextDay: false,
  peopleNeeded: 2,
  active: true,
  createdAt: '2026-12-17T09:30:00Z',
}

describe('a time of the house', () => {
  test.each([
    ['00:00', '12:00 AM'],
    ['00:05', '12:05 AM'],
    ['07:00', '7:00 AM'],
    ['11:59', '11:59 AM'],
    ['12:00', '12:00 PM'],
    ['12:30', '12:30 PM'],
    ['19:00', '7:00 PM'],
    ['23:59', '11:59 PM'],
  ])('%s reads %s', (time, shown) => {
    expect(clockTime(time)).toBe(shown)
  })

  test.each(['7:00', '24:00', '07:00:00', ''])('%j is shown as it came', (time) => {
    expect(clockTime(time)).toBe(time)
  })
})

describe('the hours of a shift', () => {
  test('a day shift', () => {
    expect(hoursOf(day)).toBe('7:00 AM to 7:00 PM')
  })

  test('a night shift says it ends the next day', () => {
    expect(hoursOf({ ...day, startsAt: '19:00', endsAt: '07:00', endsNextDay: true })).toBe(
      '7:00 PM to 7:00 AM the next day',
    )
  })

  test('says the next day only when the API does', () => {
    expect(hoursOf({ ...day, startsAt: '19:00', endsAt: '07:00', endsNextDay: false })).toBe(
      '7:00 PM to 7:00 AM',
    )
  })
})

test.each([
  [1, '1 person needed'],
  [2, '2 people needed'],
  [20, '20 people needed'],
])('%i needed reads "%s"', (peopleNeeded, shown) => {
  expect(peopleNeededOf({ ...day, peopleNeeded })).toBe(shown)
})
