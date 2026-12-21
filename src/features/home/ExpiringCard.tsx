import type { ExpiringRecord } from '@/api/planned'
import { CardGroup, CardRow, CardSection, CardText } from '@/components/CardSection'
import { daysBetween, fromToday, shortDay, type Day } from '@/lib/days'
import { calledName } from '@/lib/people'
import { count } from '@/lib/words'

/** The same three groups as the monthly email, which has the numbers and no names (D-068). */
const GROUPS = [
  { from: 0, to: 30, title: 'Within 30 days' },
  { from: 31, to: 60, title: 'In 31 to 60 days' },
  { from: 61, to: 90, title: 'In 61 to 90 days' },
]

export function ExpiringCard({ records, today }: { records: ExpiringRecord[]; today: Day }) {
  const groups = GROUPS.map(({ from, to, title }) => ({
    title,
    records: records.filter(({ expiresOn }) => {
      const days = daysBetween(today, expiresOn)

      return days >= from && days <= to
    }),
  }))

  return (
    <CardSection title="Expires in the next 90 days">
      {records.length === 0 && <CardText>Nothing.</CardText>}
      {records.length > 0 &&
        groups.map(({ title, records: rows }) =>
          rows.length === 0 ? (
            <CardText key={title}>
              <p className="font-semibold text-muted-foreground">{`${title}: none`}</p>
            </CardText>
          ) : (
            <CardGroup key={title} title={`${title}: ${count(rows.length, 'record')}`}>
              {rows.map(({ id, name, staffMember, facility, expiresOn }) => (
                <CardRow
                  key={id}
                  to={staffMember ? `/staff/${staffMember.id}` : `/locations/${facility?.id}`}
                  title={name}
                  detail={`${staffMember ? calledName(staffMember) : facility?.name} · ${shortDay(expiresOn)}, ${fromToday(expiresOn, today)}`}
                />
              ))}
            </CardGroup>
          ),
        )}
    </CardSection>
  )
}
