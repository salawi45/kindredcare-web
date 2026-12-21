import type { Failure } from '@/api/client'
import type {
  ComplaintSource,
  ComplaintStep,
  ComplaintStepName,
  ComplaintSummary,
  DrillKind,
  IncidentKind,
  IncidentRecipient,
  TrainingDelivery,
} from '@/api/planned'

type Labels<Value extends string> = readonly { value: Value; label: string }[]

export const DRILL_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This drill was not found.',
}

export const INCIDENT_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This incident was not found.',
}

export const COMPLAINT_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This complaint was not found.',
}

export const TRAINING_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This training was not found.',
}

export const REVIEW_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This review was not found.',
}

export const DELIVERIES = [
  { value: 'in_person', label: 'In person' },
  { value: 'online', label: 'Online' },
  { value: 'hands_on', label: 'Hands-on' },
] as const satisfies Labels<TrainingDelivery>

export const DRILL_KINDS = [
  { value: 'fire', label: 'Fire drill' },
  { value: 'disaster', label: 'Disaster drill' },
  { value: 'orientation', label: 'New-hire orientation' },
] as const satisfies Labels<DrillKind>

/** The eight kinds of the state regulation, in short. */
export const INCIDENT_KINDS = [
  { value: 'injury_or_fall', label: 'Injury or fall' },
  { value: 'missing', label: 'Missing resident' },
  { value: 'treatment_error', label: 'Medication or treatment error' },
  { value: 'abuse_or_neglect', label: 'Abuse, neglect or exploitation' },
  { value: 'assault', label: 'Assault with an injury' },
  { value: 'emergency', label: 'Fire, flood or other emergency' },
  { value: 'death', label: 'Death not from natural causes' },
  { value: 'serious_harm', label: 'Other event with serious harm' },
] as const satisfies Labels<IncidentKind>

export const RECIPIENTS = [
  { value: 'family', label: 'Family or representative' },
  { value: 'doctor', label: 'Doctor' },
  { value: 'delegating_nurse', label: 'Delegating nurse' },
  { value: 'manager', label: 'Manager' },
  { value: 'state', label: 'State licensing office' },
  { value: 'police', label: 'Police' },
  { value: 'ombudsman', label: 'Ombudsman' },
  { value: 'adult_protection', label: 'Adult protective services' },
] as const satisfies Labels<IncidentRecipient>

export const COMPLAINT_SOURCES = [
  { value: 'resident', label: 'A resident' },
  { value: 'family', label: 'A family member' },
  { value: 'staff', label: 'A staff member' },
] as const satisfies Labels<ComplaintSource>

export const STEPS = [
  { value: 'answer', label: 'Answer' },
  { value: 'investigation', label: 'Investigation' },
  { value: 'written_result', label: 'Written result' },
] as const satisfies Labels<ComplaintStepName>

export function labelOf(options: Labels<string>, value: string | null): string {
  return options.find((option) => option.value === value)?.label ?? ''
}

/** The first step still to do. undefined when the three are done. */
export function nextStep({ steps }: ComplaintSummary): ComplaintStep | undefined {
  return steps.find(({ doneOn }) => doneOn === null)
}
