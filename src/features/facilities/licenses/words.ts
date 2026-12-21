import type { Failure } from '@/api/client'
import type { HouseStatus, HouseStatusSummary, LicenseSummary } from '@/api/planned'
import { addDays, shortDay, type Day } from '@/lib/days'

export const LICENSE_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This license was not found.',
}

export const STATUS_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This change was not found.',
}

export const STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'temporarily_closed', label: 'Temporarily closed' },
  { value: 'closed', label: 'Closed' },
] as const satisfies { value: HouseStatus; label: string }[]

export function statusLabel(status: HouseStatus): string {
  return STATUSES.find(({ value }) => value === status)!.label
}

/** "Since Mar 3, 2027 · Expected to reopen Apr 1, 2027", or its first and last day once over. */
export function statusText(
  { startedOn, expectedReopeningOn }: HouseStatusSummary,
  next?: HouseStatusSummary,
): string {
  if (next) return `${shortDay(startedOn)} to ${shortDay(addDays(next.startedOn, -1))}`

  return [
    `Since ${shortDay(startedOn)}`,
    ...(expectedReopeningOn ? [`Expected to reopen ${shortDay(expectedReopeningOn)}`] : []),
  ].join(' · ')
}

/** "Ends Mar 3, 2027 · Renewal from Jan 2, 2027" */
export function licenseText({ expiresOn, startOn, replaced }: LicenseSummary, today: Day): string {
  if (replaced || expiresOn < today) return `Ended ${shortDay(expiresOn)}`

  return `Ends ${shortDay(expiresOn)} · Renewal from ${shortDay(startOn)}`
}
