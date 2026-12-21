import type { AssessmentSummary } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ButtonLink } from '@/components/PageTop'
import { ASSESSMENT_KINDS, CARE_LEVELS, labelOf } from '@/features/residents/words'
import type { Load } from '@/hooks/useLoad'
import { shortDay } from '@/lib/days'
import { nameOf } from '@/lib/people'

interface AssessmentsCardProps {
  residentId: string
  load: Load<AssessmentSummary[]>
}

/** The assessments, latest first. */
export function AssessmentsCard({ residentId, load }: AssessmentsCardProps) {
  const path = `/residents/${residentId}/assessments`

  return (
    <CardSection
      title="Assessments"
      action={<ButtonLink to={`${path}/new`}>Add assessment</ButtonLink>}
    >
      <Loaded load={load} inCard>
        {(assessments) =>
          assessments.length === 0 ? (
            <CardText>No assessment is recorded.</CardText>
          ) : (
            <CardRows>
              {assessments.map(({ id, kind, doneOn, doneBy, levelOfCare }) => (
                <CardRow
                  key={id}
                  to={`${path}/${id}`}
                  title={labelOf(ASSESSMENT_KINDS, kind)}
                  detail={[
                    shortDay(doneOn),
                    nameOf(doneBy),
                    labelOf(CARE_LEVELS, String(levelOfCare)),
                  ].join(' · ')}
                />
              ))}
            </CardRows>
          )
        }
      </Loaded>
    </CardSection>
  )
}
