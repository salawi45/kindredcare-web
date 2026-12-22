import type { Facility } from '@/api/facilities'
import type { HouseStatus, HouseStatusSummary } from '@/api/planned'
import { addDays, shortDay, today, type Day } from '@/lib/days'

/**
 * Today at a house. Without one, today where the active houses are, and only then on this
 * device: a tablet can be set to another time zone.
 */
export function todayAt(houses: Facility[], houseId?: string | null): Day {
  const house =
    houses.find(({ id }) => id === houseId) ?? houses.find(({ active }) => active) ?? houses[0]

  return today(house?.timeZone)
}

export function activeHouses(houses: Facility[]): Facility[] {
  return houses.filter(({ active }) => active)
}

/** The house an address asks for, or the first active one. */
export function chosenHouse(houses: Facility[], asked: string | null): Facility | undefined {
  return houses.find(({ id }) => id === asked) ?? activeHouses(houses)[0] ?? houses[0]
}

export const STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'temporarily_closed', label: 'Temporarily closed' },
  { value: 'closed', label: 'Closed' },
] as const satisfies { value: HouseStatus; label: string }[]

export function statusLabel(status: HouseStatus): string {
  return STATUSES.find(({ value }) => value === status)!.label
}

/** "Since Mar 3, 2027 · Expected to reopen Apr 1, 2027", or its first and last day once over. */
export function statusText(
  { startedOn, expectedReopeningOn }: HouseStatusSummary,
  next?: HouseStatusSummary,
): string {
  if (next) return `${shortDay(startedOn)} to ${shortDay(addDays(next.startedOn, -1))}`

  return [
    `Since ${shortDay(startedOn)}`,
    ...(expectedReopeningOn ? [`Expected to reopen ${shortDay(expectedReopeningOn)}`] : []),
  ].join(' · ')
}
