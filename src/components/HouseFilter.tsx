import type { Facility } from '@/api/facilities'
import { ChipFilter } from '@/components/ui/chip-filter'
import { activeHouses } from '@/lib/houses'

const ALL = 'all'

interface HouseFilterProps {
  houses: Facility[]
  /** null for all of them. */
  value: string | null
  onChange: (houseId: string | null) => void
  /** Offers all of them together. */
  withAll?: boolean
}

/** Chooses a house. Not shown when there is only one, because there is nothing to choose. */
export function HouseFilter({ houses, value, onChange, withAll = false }: HouseFilterProps) {
  const active = activeHouses(houses)
  // An inactive house stays in the list while it is the one on the screen.
  const shown = houses.filter((house) => house.active || house.id === value)
  if (active.length < 2 && shown.length < 2) return null

  const options = shown.map(({ id, name }) => ({ value: id, label: name }))

  return (
    <ChipFilter
      aria-label="Location"
      options={withAll ? [{ value: ALL, label: 'All' }, ...options] : options}
      value={value ?? ALL}
      onValueChange={(chosen) => onChange(chosen === ALL ? null : chosen)}
    />
  )
}
