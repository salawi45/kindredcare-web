import type { Facility } from '@/api/facilities'
import { useChoices } from '@/hooks/useChoices'
import { addDays, isDay, weekStart } from '@/lib/days'
import { chosenHouse, todayAt } from '@/lib/houses'

/** The day an address asks for, or today, and the house. The week follows from the day. */
export function useWeek(houses: Facility[]) {
  const { chosen, choose } = useChoices()
  const house = chosenHouse(houses, chosen('house'))
  const today = todayAt(houses, house?.id)
  const asked = chosen('day')
  const day = asked && isDay(asked) ? asked : today
  const from = weekStart(day)

  return {
    house,
    today,
    day,
    from,
    to: addDays(from, 6),
    choose,
    query: `house=${house?.id ?? ''}&day=${day}`,
  }
}
