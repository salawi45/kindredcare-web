import type { Failure } from '@/api/client'
import type { LicenseSummary } from '@/api/planned'
import { shortDay, type Day } from '@/lib/days'

export const LICENSE_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This license was not found.',
}

export const STATUS_MESSAGES: Partial<Record<Failure['kind'], string>> = {
  'not-found': 'This change was not found.',
}

/** "Ends Mar 3, 2027 · Renewal from Jan 2, 2027" */
export function licenseText({ expiresOn, startOn, replaced }: LicenseSummary, today: Day): string {
  if (replaced || expiresOn < today) return `Ended ${shortDay(expiresOn)}`

  return `Ends ${shortDay(expiresOn)} · Renewal from ${shortDay(startOn)}`
}
