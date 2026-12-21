import { listTrainings } from '@/api/trainings'
import { Loaded } from '@/components/CardSection'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RowLink, RowList } from '@/components/RowLink'
import { DELIVERIES, labelOf } from '@/features/records/words'
import { useLoad } from '@/hooks/useLoad'
import { shortDay } from '@/lib/days'
import { count, hoursText } from '@/lib/words'

export function TrainingsPage() {
  const load = useLoad(listTrainings())

  return (
    <>
      <PageTop
        title="Training sessions"
        detail="Each person's yearly training is followed under Compliance."
      >
        <ButtonLink to="/records">Records</ButtonLink>
        <ButtonLink to="/records/trainings/new" variant="default">
          Record a session
        </ButtonLink>
      </PageTop>
      <Loaded load={load}>
        {(trainings) =>
          trainings.length === 0 ? (
            <p>No session is recorded yet.</p>
          ) : (
            <RowList>
              {trainings.map(({ id, name, heldOn, hours, delivery, participantCount }) => (
                <li key={id}>
                  <RowLink
                    to={`/records/trainings/${id}`}
                    title={name}
                    detail={[
                      shortDay(heldOn),
                      hoursText(hours),
                      labelOf(DELIVERIES, delivery),
                      count(participantCount, 'person', 'people'),
                    ].join(' · ')}
                  />
                </li>
              ))}
            </RowList>
          )
        }
      </Loaded>
    </>
  )
}
