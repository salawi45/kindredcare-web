import type { Result } from '@/api/client'
import type { Facility } from '@/api/facilities'
import type { Shift } from '@/api/shifts'
import { ListCard } from '@/features/facilities/ListCard'
import { hoursOf, peopleNeededOf } from '@/features/facilities/shifts/hours'

interface ShiftsCardProps {
  facility: Facility
  load: { result: Result<Shift[]> | null; retry: () => void }
}

export function ShiftsCard({ facility, load }: ShiftsCardProps) {
  const base = `/locations/${facility.id}/shifts`

  return (
    <ListCard
      title="Shifts"
      load={load}
      empty="No shifts yet."
      add={{ to: `${base}/new`, label: 'Add shift' }}
      row={(shift) => ({
        title: shift.name,
        // Two blocks, so a narrow screen breaks the line between them, not inside one.
        detail: (
          <>
            <span className="inline-block">{`${hoursOf(shift)},`}</span>{' '}
            <span className="inline-block">{peopleNeededOf(shift)}</span>
          </>
        ),
        editTo: `${base}/${shift.id}/edit`,
      })}
    />
  )
}
