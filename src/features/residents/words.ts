import type { Failure } from '@/api/client'
import type {
  AssessmentKind,
  AssessmentOutcomes,
  Bed,
  ContactAuthority,
} from '@/api/planned'
import type { Stay } from '@/api/residents'

export const RESIDENT_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This resident was not found.',
}

export const STAY_KINDS = [
  { value: 'long_term', label: 'Long term' },
  { value: 'respite', label: 'Respite' },
  { value: 'emergency_placement', label: 'Emergency placement' },
] as const satisfies { value: Stay['kind']; label: string }[]

export const END_REASONS = [
  { value: 'discharge', label: 'Discharge' },
  { value: 'transfer', label: 'Transfer' },
  { value: 'death', label: 'Death' },
] as const satisfies { value: NonNullable<Stay['endReason']>; label: string }[]

export const AUTHORITIES = [
  { value: 'health_care_agent', label: 'Health care decisions' },
  { value: 'guardian', label: 'Everything, as guardian' },
  { value: 'power_of_attorney', label: 'Money and property, with a power of attorney' },
  { value: 'pays_bills', label: 'The bills' },
] as const satisfies { value: ContactAuthority; label: string }[]

export const ASSESSMENT_KINDS = [
  { value: 'full', label: 'Full assessment' },
  { value: 'six_month_review', label: 'Six-month review' },
  { value: 'nurse_visit', label: '45-day nurse visit' },
  { value: 'medication_review', label: 'Medication review' },
  { value: 'after_hospital', label: 'After a hospital stay' },
] as const satisfies { value: AssessmentKind; label: string }[]

export const CARE_LEVELS = [
  { value: '1', label: 'Level 1' },
  { value: '2', label: 'Level 2' },
  { value: '3', label: 'Level 3' },
] as const

export const MEDICATION = [
  { value: 'alone', label: 'On their own' },
  { value: 'with_help', label: 'With reminders or help' },
  { value: 'given_by_staff', label: 'Given by staff' },
] as const satisfies { value: AssessmentOutcomes['medication']; label: string }[]

export const DECISIONS = [
  { value: 'own_decisions', label: 'They decide' },
  { value: 'some_decisions', label: 'They decide some things' },
  { value: 'someone_else', label: 'Someone else decides' },
] as const satisfies { value: AssessmentOutcomes['decisionCapacity']; label: string }[]

export const NOTE_RULE =
  "Don't write a diagnosis, medication, vital signs, test results or ID numbers."

export function labelOf(
  options: readonly { value: string; label: string }[],
  value: string | null,
): string {
  return options.find((option) => option.value === value)?.label ?? ''
}

/** "Room 2, bed 1". A room with one bed needs no bed number. */
export function roomAndBed(room: { name: string }, bed: Bed, beds: number): string {
  return beds > 1 ? `${room.name}, bed ${bed}` : room.name
}
