import { listFacilities, type Facility } from '@/api/facilities'
import { listIncidents } from '@/api/incidents'
import { Loaded } from '@/components/CardSection'
import { HouseFilter } from '@/components/HouseFilter'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RowLink, RowList } from '@/components/RowLink'
import { ReportTag } from '@/features/records/ReportTag'
import { INCIDENT_KINDS, labelOf } from '@/features/records/words'
import { useChoices } from '@/hooks/useChoices'
import { useLoad } from '@/hooks/useLoad'
import { momentText } from '@/lib/days'
import { count } from '@/lib/words'

export function IncidentsPage() {
  const houses = useLoad(listFacilities())

  return (
    <>
      <PageTop
        title="Incidents"
        detail="The report is due 24 hours after someone learned about it."
      >
        <ButtonLink to="/records">Records</ButtonLink>
        <ButtonLink to="/records/incidents/new" variant="default">
          Record an incident
        </ButtonLink>
      </PageTop>
      <Loaded load={houses}>{(loaded) => <Incidents houses={loaded} />}</Loaded>
    </>
  )
}

function Incidents({ houses }: { houses: Facility[] }) {
  const { chosen, choose } = useChoices()
  const house = chosen('house')
  const load = useLoad(listIncidents(house ?? undefined))

  return (
    <>
      <HouseFilter
        houses={houses}
        value={house}
        onChange={(id) => choose({ house: id })}
        withAll
      />
      <Loaded load={load}>
        {(incidents) => (
          <>
            <p role="status" className="text-muted-foreground">
              {incidents.length === 0
                ? 'No incident is recorded.'
                : count(incidents.length, 'incident')}
            </p>
            {incidents.length > 0 && (
              <RowList>
                {incidents.map((incident) => (
                  <li key={incident.id}>
                    <RowLink
                      to={`/records/incidents/${incident.id}`}
                      title={labelOf(INCIDENT_KINDS, incident.kind)}
                      detail={`${incident.facility.name} · Learned ${momentText(incident.knownAt)}`}
                      tags={<ReportTag incident={incident} />}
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
