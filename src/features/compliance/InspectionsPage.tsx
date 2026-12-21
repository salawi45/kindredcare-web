import { listFacilities, type Facility } from '@/api/facilities'
import { listInspections } from '@/api/inspections'
import { Loaded } from '@/components/CardSection'
import { HouseFilter } from '@/components/HouseFilter'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RowLink, RowList } from '@/components/RowLink'
import { VerdictTag } from '@/features/compliance/VerdictTag'
import { useChoices } from '@/hooks/useChoices'
import { useLoad } from '@/hooks/useLoad'
import { shortDay } from '@/lib/days'
import { count } from '@/lib/words'

export function InspectionsPage() {
  const houses = useLoad(listFacilities())

  return (
    <>
      <PageTop
        title="Inspection log"
        detail="Every visit that ends with a verdict. The verdict is the one written on the report."
      >
        <ButtonLink to="/compliance">Compliance</ButtonLink>
        <ButtonLink to="/compliance/inspections/new" variant="default">
          Log an inspection
        </ButtonLink>
      </PageTop>
      <Loaded load={houses}>{(loaded) => <Log houses={loaded} />}</Loaded>
    </>
  )
}

function Log({ houses }: { houses: Facility[] }) {
  const { chosen, choose } = useChoices()
  const house = chosen('house')
  const load = useLoad(listInspections(house ?? undefined))

  return (
    <>
      <HouseFilter
        houses={houses}
        value={house}
        onChange={(id) => choose({ house: id })}
        withAll
      />
      <Loaded load={load}>
        {(inspections) => (
          <>
            <p role="status" className="text-muted-foreground">
              {inspections.length === 0
                ? 'No inspection is logged yet.'
                : count(inspections.length, 'inspection')}
            </p>
            {inspections.length > 0 && (
              <RowList>
                {inspections.map(({ id, subject, facility, inspectedOn, inspector, verdict }) => (
                  <li key={id}>
                    <RowLink
                      to={`/compliance/inspections/${id}`}
                      title={subject}
                      detail={`${shortDay(inspectedOn)} · ${facility.name} · ${inspector}`}
                      tags={<VerdictTag verdict={verdict} />}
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
