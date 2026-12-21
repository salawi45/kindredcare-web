import type { IncidentSummary } from '@/api/planned'
import { Tag } from '@/components/Tag'
import { hoursFromNow, isPast } from '@/lib/days'

/** Where the report is. A fact about the file, never about what happened. */
export function ReportTag({ incident }: { incident: IncidentSummary }) {
  const { reportDueAt, reportedAt } = incident
  if (reportedAt !== null) return <Tag tone="done">Report added</Tag>

  return isPast(reportDueAt) ? (
    <Tag tone="alert">Report overdue</Tag>
  ) : (
    <Tag tone="strong">{`Report due ${hoursFromNow(reportDueAt)}`}</Tag>
  )
}
