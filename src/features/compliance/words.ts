import type { Failure } from '@/api/client'
import type {
  CalendarPeriod,
  CompletionVoidReason,
  InspectionVerdict,
  Named,
  Requirement,
  RequirementArea,
  RequirementTarget,
  SourceClass,
} from '@/api/planned'
import { shortDay } from '@/lib/days'
import { listOf } from '@/lib/words'

type Labels<Value extends string> = readonly { value: Value; label: string }[]

export const ENTRY_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This entry was not found.',
}

export const ITEM_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This item was not found.',
}

export const INSPECTION_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This inspection was not found.',
}

export const AREAS = [
  { value: 'personnel_file', label: 'Personnel file' },
  { value: 'training', label: 'Training and certificates' },
  { value: 'staff_health', label: 'Medical papers of staff' },
  { value: 'license', label: 'Licenses' },
  { value: 'premises', label: 'House and safety' },
  { value: 'drill', label: 'Drills' },
  { value: 'resident', label: 'Residents' },
] as const satisfies Labels<RequirementArea>

export const TARGETS = [
  { value: 'staff', label: 'Each staff member' },
  { value: 'facility', label: 'Each location' },
  { value: 'shift', label: 'Each shift of a location' },
  { value: 'resident', label: 'Each resident' },
] as const satisfies Labels<RequirementTarget>

export const SOURCES = [
  { value: 'regulation', label: 'State regulation' },
  { value: 'state_form', label: 'State form' },
  { value: 'county', label: 'County' },
  { value: 'facility_policy', label: 'Our own policy' },
  { value: 'agency_promise', label: 'Something we promised an agency' },
] as const satisfies Labels<SourceClass>

export const PERIODS = [
  { value: 'week', label: 'Every week' },
  { value: 'month', label: 'Every month' },
  { value: 'quarter', label: 'Every quarter' },
  { value: 'half_year', label: 'Every half year' },
  { value: 'year', label: 'Every year' },
] as const satisfies Labels<CalendarPeriod>

export const VERDICTS = [
  { value: 'passed', label: 'Passed' },
  { value: 'points_to_fix', label: 'Points to fix' },
  { value: 'failed', label: 'Failed' },
] as const satisfies Labels<InspectionVerdict>

export const VOID_REASONS = [
  { value: 'by_mistake', label: 'It was marked by mistake' },
  { value: 'wrong_day', label: 'The day was wrong' },
  { value: 'wrong_proof', label: 'The proof was wrong' },
] as const satisfies Labels<CompletionVoidReason>

export function labelOf(options: Labels<string>, value: string | null): string {
  return options.find((option) => option.value === value)?.label ?? ''
}

/** The verdict as it is written on the report. The app never works one out (D-057). */
export function verdictText(verdict: InspectionVerdict | null): string {
  return verdict === null ? 'No report yet' : labelOf(VERDICTS, verdict)
}

/** Where the days of a deadline are counted from. */
export const STARTS: Record<RequirementTarget, string> = {
  staff: 'the hire date',
  resident: 'the move-in date',
  facility: 'the day the item is added',
  shift: 'the day the item is added',
}

/** "Every quarter, on each shift", "Within 7 days of the hire date". */
export function timingText({ rule, appliesTo }: Pick<Requirement, 'rule' | 'appliesTo'>): string {
  switch (rule.type) {
    case 'after_start':
      return `Once, within ${daysText(rule.days)} of ${STARTS[appliesTo]}`
    case 'every':
      return labelOf(PERIODS, rule.period) + (appliesTo === 'shift' ? ', on each shift' : '')
    case 'after_last':
      return `Again ${daysText(rule.days)} after the last time`
    case 'yearly':
      return `Every year, by ${monthAndDay(rule.month, rule.day)}`
    case 'once_on':
      return `Once, by ${shortDay(rule.dueOn)}`
    case 'after_return':
      return `Within ${daysText(rule.days)} of each return from the hospital`
    case 'until_expiry':
      return 'Within 30 days of the start, then when each certificate on the staff record expires'
  }
}

function daysText(days: number): string {
  return days === 365 ? '1 year' : days === 1 ? '1 day' : `${days} days`
}

function monthAndDay(month: number, day: number): string {
  return new Date(Date.UTC(2000, month - 1, day)).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

/** "CNA and Lead CNA", "Every staff member", "House I". */
export function whoText({ appliesTo, positions, facilities }: Requirement): string {
  const only = (some: Named[]) => listOf(some.map(({ name }) => name))
  switch (appliesTo) {
    case 'staff':
      return positions.length === 0 ? 'Every staff member' : only(positions)
    case 'resident':
      return facilities.length === 0 ? 'Every resident' : `Residents of ${only(facilities)}`
    case 'facility':
      return facilities.length === 0 ? 'Every location' : only(facilities)
    case 'shift':
      return facilities.length === 0 ? 'Every location, each shift' : `${only(facilities)}, each shift`
  }
}

/** "COMAR 10.07.14.19, not validated yet". Nothing is validated until a person says so (D-018). */
export function validationText({ validatedBy, validatedOn }: Requirement): string {
  return validatedBy
    ? `Validated by ${validatedBy}${validatedOn ? `, ${shortDay(validatedOn)}` : ''}`
    : 'Not validated yet'
}
