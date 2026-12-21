import type { TrainingSummary } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import type { Load } from '@/hooks/useLoad'
import { shortDay } from '@/lib/days'
import { hoursText } from '@/lib/words'

/** The training sessions a person completed. They are recorded under Records. */
export function TrainingsCard({ load }: { load: Load<TrainingSummary[]> }) {
  return (
    <CardSection title="Training sessions">
      <Loaded load={load} inCard>
        {(trainings) =>
          trainings.length === 0 ? (
            <CardText>None recorded.</CardText>
          ) : (
            <CardRows>
              {trainings.map(({ id, name, heldOn, hours }) => (
                <CardRow
                  key={id}
                  to={`/records/trainings/${id}`}
                  title={name}
                  detail={`${shortDay(heldOn)} · ${hoursText(hours)}`}
                />
              ))}
            </CardRows>
          )
        }
      </Loaded>
    </CardSection>
  )
}
