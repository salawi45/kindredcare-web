import { listComplaints } from '@/api/complaints'
import { listFacilities, type Facility } from '@/api/facilities'
import type { ComplaintSummary } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { HouseFilter } from '@/components/HouseFilter'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RowLink, RowList } from '@/components/RowLink'
import { StepTag } from '@/features/records/StepTag'
import { COMPLAINT_SOURCES, labelOf, nextStep, STEPS } from '@/features/records/words'
import { useChoices } from '@/hooks/useChoices'
import { useLoad } from '@/hooks/useLoad'
import { shortDay } from '@/lib/days'
import { todayAt } from '@/lib/houses'
import { count } from '@/lib/words'

export function ComplaintsPage() {
  const houses = useLoad(listFacilities())

  return (
    <>
      <PageTop title="Complaints" detail="Each one has three steps, with a date for each.">
        <ButtonLink to="/records">Records</ButtonLink>
        <ButtonLink to="/records/complaints/new" variant="default">
          Log a complaint
        </ButtonLink>
      </PageTop>
      <Loaded load={houses}>{(loaded) => <Complaints houses={loaded} />}</Loaded>
    </>
  )
}

function Complaints({ houses }: { houses: Facility[] }) {
  const { chosen, choose } = useChoices()
  const house = chosen('house')
  const load = useLoad(listComplaints(house ?? undefined))

  return (
    <>
      <HouseFilter
        houses={houses}
        value={house}
        onChange={(id) => choose({ house: id })}
        withAll
      />
      <Loaded load={load}>
        {(complaints) => (
          <>
            <p role="status" className="text-muted-foreground">
              {complaints.length === 0
                ? 'No complaint is logged.'
                : count(complaints.length, 'complaint')}
            </p>
            {complaints.length > 0 && (
              <RowList>
                {complaints.map((complaint) => (
                  <li key={complaint.id}>
                    <RowLink
                      to={`/records/complaints/${complaint.id}`}
                      title={`From ${sourceText(complaint)}`}
                      detail={[
                        shortDay(complaint.receivedOn),
                        complaint.facility.name,
                        nextText(complaint),
                      ].join(' · ')}
                      tags={
                        <StepTag
                          step={nextStep(complaint)}
                          today={todayAt(houses, complaint.facility.id)}
                        />
                      }
                    />
                  </li>
                ))}
              </RowList>
            )}
          </>
        )}
      </Loaded>
    </>
  )
}

function sourceText({ receivedFrom }: ComplaintSummary): string {
  return labelOf(COMPLAINT_SOURCES, receivedFrom).replace(/^A/, 'a')
}

function nextText(complaint: ComplaintSummary): string {
  const step = nextStep(complaint)

  return step
    ? `${labelOf(STEPS, step.name)} due ${shortDay(step.dueOn)}`
    : 'The three steps are done'
}
