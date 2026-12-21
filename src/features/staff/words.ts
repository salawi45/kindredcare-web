import type { Failure } from '@/api/client'
import type { StaffWarningKind } from '@/api/planned'
import type { Certification, EducationLevel } from '@/api/staff'
import { shortDay } from '@/lib/days'

export const STAFF_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This staff member was not found.',
}

export const EDUCATION_LEVELS = [
  { value: 'no_diploma', label: 'No high school diploma' },
  { value: 'high_school', label: 'High school diploma or GED' },
  { value: 'some_college', label: 'Some college, no degree' },
  { value: 'trade_certificate', label: 'Trade or vocational certificate' },
  { value: 'associate', label: 'Associate degree' },
  { value: 'bachelor', label: "Bachelor's degree" },
  { value: 'master', label: "Master's degree" },
  { value: 'doctorate', label: 'Doctorate' },
] as const satisfies { value: EducationLevel; label: string }[]

export const WARNING_KINDS = [
  { value: 'verbal_warning', label: 'Verbal warning' },
  { value: 'written_warning', label: 'Written warning' },
  { value: 'probation', label: 'Probation' },
] as const satisfies { value: StaffWarningKind; label: string }[]

export function labelOf(
  options: readonly { value: string; label: string }[],
  value: string,
): string {
  return options.find((option) => option.value === value)?.label ?? ''
}

/** "Since Jan 5, 2024", or "Jan 5, 2024 to Mar 1, 2025". */
export function periodText(startedOn: string, endedOn: string | null): string {
  return endedOn
    ? `${shortDay(startedOn)} to ${shortDay(endedOn)}`
    : `Since ${shortDay(startedOn)}`
}

/** Says that a date has passed, never what that means for the person (D-032). */
export function expiryText({ expiresOn, expired }: Certification): string {
  if (expiresOn === null) return 'No expiry date recorded'

  return expired ? `Expired on ${shortDay(expiresOn)}` : `Expires on ${shortDay(expiresOn)}`
}
