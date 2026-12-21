import type { Result } from '@/api/client'
import type { Occupancy } from '@/api/planned'
import { SelectField } from '@/components/RecordForm'
import { freeBeds } from '@/features/residents/beds'
import type { RecordFormState } from '@/hooks/useRecordForm'

/** Chosen when someone moves in before their room is decided. */
export const LATER = 'later'

interface BedFieldProps<Draft extends { roomId: string }> {
  form: RecordFormState<Draft>
  /** null while loading, undefined while no location is chosen. */
  occupancy: Result<Occupancy[]> | null | undefined
  /** Offers to leave it for later. */
  canWait?: boolean
}

/** The beds that are free on a day. A taken one is never offered. */
export function BedField<Draft extends { roomId: string }>({
  form,
  occupancy,
  canWait = false,
}: BedFieldProps<Draft>) {
  const beds = occupancy?.ok ? occupancy.data.flatMap(freeBeds) : []

  return (
    <SelectField
      form={form}
      // Every form that has this field calls it `roomId`, as the API does.
      name={'roomId' as Parameters<typeof SelectField<Draft>>[0]['name']}
      label="Free beds"
      hint={hintFor(occupancy, beds.length)}
      placeholder="Choose one"
      options={canWait ? [...beds, { value: LATER, label: 'Decide later' }] : beds}
    />
  )
}

function hintFor(occupancy: BedFieldProps<never>['occupancy'], free: number): string | undefined {
  if (occupancy === undefined) return 'Choose a location first.'
  if (occupancy === null) return 'Looking for free beds…'
  if (!occupancy.ok) return "The free beds can't be shown right now."

  return free === 0 ? 'No bed is free on that day.' : undefined
}
