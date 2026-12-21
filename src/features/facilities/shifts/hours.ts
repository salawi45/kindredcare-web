import type { Shift } from '@/api/shifts'

export { clockTime, hoursOf } from '@/lib/hours'

export function peopleNeededOf({ peopleNeeded }: Shift): string {
  return peopleNeeded === 1 ? '1 person needed' : `${peopleNeeded} people needed`
}
