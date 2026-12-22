import { useNavigate, useParams } from 'react-router'
import { getTraining, updateTraining } from '@/api/trainings'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Detail, Details } from '@/components/Details'
import { FilesCard } from '@/components/FilesCard'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { DELIVERIES, labelOf, TRAINING_MESSAGES } from '@/features/records/words'
import { nothing, useLoad } from '@/hooks/useLoad'
import { longDay } from '@/lib/days'
import { nameOf } from '@/lib/people'
import { hoursText } from '@/lib/words'

const TRAININGS = '/records/trainings'

export function TrainingPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const load = useLoad(getTraining(id))

  return (
    <>
      <PageTop title="Training session" heading={load.result?.ok ? load.result.data.name : undefined}>
        <ButtonLink to={TRAININGS}>All sessions</ButtonLink>
        <ButtonLink to={`${TRAININGS}/${id}/edit`}>Edit</ButtonLink>
      </PageTop>
      <Loaded load={load} messages={TRAINING_MESSAGES}>
        {({ heldOn, hours, content, delivery, participants, documents }) => (
          <>
            <Details>
              <Detail label="Date">{longDay(heldOn)}</Detail>
              <Detail label="Length">{hoursText(hours)}</Detail>
              <Detail label="Content">{content}</Detail>
              <Detail label="How it was given">{labelOf(DELIVERIES, delivery)}</Detail>
            </Details>
            <CardSection title="Who completed it">
              <CardRows>
                {participants.map((person) => (
                  <CardRow key={person.id} to={`/staff/${person.id}`} title={nameOf(person)} />
                ))}
              </CardRows>
              <CardText>
                <p>Each person's own item is still marked done by someone, under Compliance.</p>
              </CardText>
            </CardSection>
            <FilesCard load={nothing(documents)} addTo={`${TRAININGS}/${id}/files/new`} />
            <ConfirmAction
              label="Remove this session"
              question="Remove this session?"
              consequence="Do this only for one entered by mistake. It is kept, and leaves every list."
              confirmLabel="Remove"
              workingLabel="Removing…"
              destructive
              request={() => updateTraining(id, { voided: true })}
              onDone={() => {
                void navigate(TRAININGS, { replace: true })
                return 'leaving'
              }}
            />
          </>
        )}
      </Loaded>
    </>
  )
}
