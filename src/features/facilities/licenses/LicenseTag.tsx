import type { LicenseSummary } from '@/api/planned'
import { Tag } from '@/components/Tag'
import type { Day } from '@/lib/days'

/** What the dates of a license say today. Nothing while the renewal is still far. */
export function LicenseTag({ license, today }: { license: LicenseSummary; today: Day }) {
  const { expiresOn, startOn, replaced } = license
  if (replaced) return <Tag>Renewed</Tag>
  if (expiresOn < today) return <Tag tone="alert">Expired</Tag>

  return startOn <= today ? <Tag tone="strong">Start the renewal</Tag> : null
}
