import type { Facility } from '@/api/facilities'
import { today, type Day } from '@/lib/days'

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
