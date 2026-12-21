import type { ObligationState, ObligationSummary } from '@/api/planned'
import { shortDay } from '@/lib/days'
import { calledName } from '@/lib/people'

export const STATE_LABELS: Record<ObligationState, string> = {
  overdue: 'Overdue',
  due: 'Due',
  upcoming: 'Upcoming',
  done: 'Done',
}

/** "Fire drill, 1st quarter 2027" */
export function entryName({ requirement, period }: ObligationSummary): string {
  return period ? `${requirement.name}, ${period}` : requirement.name
}

/** Who or what an entry is for: a person, a resident, a house or one of its shifts. */
export function subjectName({ subject }: Pick<ObligationSummary, 'subject'>): string {
  const { staffMember, resident, facility, shift } = subject
  if (staffMember) return calledName(staffMember)
  if (resident) return calledName(resident)

  return shift ? `${facility?.name}, ${shift.name} shift` : (facility?.name ?? '')
}

/** "Due Jan 4, 2027", or "Done Jan 2, 2027". */
export function whenText({ dueOn, doneOn }: ObligationSummary): string {
  return doneOn ? `Done ${shortDay(doneOn)}` : `Due ${shortDay(dueOn)}`
}
