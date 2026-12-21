import type { Facility } from '@/api/facilities'
import type { HouseStatuses } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ButtonLink } from '@/components/PageTop'
import { Tag } from '@/components/Tag'
import { statusLabel, statusText } from '@/features/facilities/licenses/words'
import type { Load } from '@/hooks/useLoad'
import { useSession } from '@/hooks/useSession'
import { count } from '@/lib/words'

interface HouseStatusCardProps {
  facility: Facility
  load: Load<HouseStatuses>
}

/** Whether a house is open, since when, and the times it was closed. */
export function HouseStatusCard({ facility, load }: HouseStatusCardProps) {
  const { isAdministrator } = useSession()
  const base = `/locations/${facility.id}/status`

  return (
    <CardSection
      title="Open or closed"
      action={isAdministrator && <ButtonLink to={`${base}/new`}>Change</ButtonLink>}
    >
      <Loaded load={load} inCard>
        {({ statuses, daysWithoutResident }) => (
          <>
            {statuses.length === 0 && <CardText>Open. It was never closed here.</CardText>}
            {daysWithoutResident !== null && (
              <CardText>
                <p>
                  <span className="font-semibold">
                    {`Nobody lives here since ${count(daysWithoutResident, 'day')}.`}
                  </span>{' '}
                  The state counts these days, up to 180 in a row.
                </p>
              </CardText>
            )}
            {statuses.length > 0 && (
              <CardRows>
                {statuses.map((status, index) => (
                  <CardRow
                    key={status.id}
                    to={`${base}/${status.id}`}
                    title={statusLabel(status.status)}
                    detail={statusText(status, statuses[index - 1])}
                    tags={
                      index === 0 && (
                        <Tag tone={status.status === 'open' ? 'done' : 'strong'}>Now</Tag>
                      )
                    }
                  />
                ))}
              </CardRows>
            )}
          </>
        )}
      </Loaded>
    </CardSection>
  )
}
