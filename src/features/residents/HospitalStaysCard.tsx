import type { HospitalStay } from '@/api/planned'
import type { Resident } from '@/api/residents'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ButtonLink } from '@/components/PageTop'
import type { Load } from '@/hooks/useLoad'
import { shortDay } from '@/lib/days'
import { whenText } from '@/lib/obligations'

interface HospitalStaysCardProps {
  resident: Resident
  load: Load<HospitalStay[]>
}

/** When they left for the hospital and came back. The stay and the room are kept. */
export function HospitalStaysCard({ resident, load }: HospitalStaysCardProps) {
  const path = `/residents/${resident.id}/hospital-stays`
  const away = load.result?.ok && load.result.data.some(({ returnedOn }) => !returnedOn)

  return (
    <CardSection
      title="Hospital stays"
      action={
        resident.openStay && !away ? (
          <ButtonLink to={`${path}/new`}>Left for the hospital</ButtonLink>
        ) : undefined
      }
    >
      <Loaded load={load} inCard>
        {(stays) =>
          stays.length === 0 ? (
            <CardText>No hospital stay is recorded.</CardText>
          ) : (
            <CardRows>
              {stays.map((stay) => (
                <CardRow
                  key={stay.id}
                  title={stay.destination}
                  detail={detailOf(stay)}
                  action={
                    <ButtonLink
                      to={`${path}/${stay.id}/edit`}
                      variant={stay.returnedOn ? 'outline' : 'default'}
                      about={`${stay.destination}, ${shortDay(stay.leftOn)}`}
                    >
                      {stay.returnedOn ? 'Edit' : 'Record the return'}
                    </ButtonLink>
                  }
                />
              ))}
            </CardRows>
          )
        }
      </Loaded>
    </CardSection>
  )
}

function detailOf({ leftOn, returnedOn, entry }: HospitalStay): string {
  if (!returnedOn) return `Left ${shortDay(leftOn)}. The room is kept.`
  const days = `${shortDay(leftOn)} to ${shortDay(returnedOn)}`

  return entry && entry.doneOn === null ? `${days} · New assessment ${lower(whenText(entry))}` : days
}

function lower(words: string): string {
  return words.charAt(0).toLowerCase() + words.slice(1)
}
