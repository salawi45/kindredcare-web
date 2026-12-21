import type { ScheduledShift, ShiftAssignment } from '@/api/planned'
import { count } from '@/lib/words'

export function shiftAddress(facilityId: string, { shift, day }: ScheduledShift): string {
  return `/schedule/${facilityId}/${day}/${shift.id}`
}

/** What is worth knowing about a shift. Facts only: none of them stops anyone (D-060). */
export function factsOf(scheduled: ScheduledShift): string[] {
  const { shift, people, caregivers, started, hasCertificate, residentsWithoutCaregiver } =
    scheduled
  const facts: string[] = []
  if (caregivers < shift.peopleNeeded) {
    facts.push(`${caregivers} of ${shift.peopleNeeded} ${started ? 'on the shift' : 'planned'}`)
  }
  if (people.length > 0 && !hasCertificate) facts.push('No current CPR certificate recorded')
  if (caregivers > 0 && residentsWithoutCaregiver > 0) {
    facts.push(`${count(residentsWithoutCaregiver, 'resident')} with no caregiver`)
  }

  return facts
}

/** Expected on the shift, or came. */
export function isThere({ inactive, worked }: ShiftAssignment): boolean {
  return !inactive && worked !== false
}
