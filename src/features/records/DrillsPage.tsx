import { listDrills, listOwedDrills } from '@/api/drills'
import { listFacilities, type Facility } from '@/api/facilities'
import type { DrillSummary, ObligationSummary } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { HouseFilter } from '@/components/HouseFilter'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { StateTag } from '@/components/StateTag'
import { Tag } from '@/components/Tag'
import { DRILL_KINDS, labelOf } from '@/features/records/words'
import { useChoices } from '@/hooks/useChoices'
import { together, useLoad } from '@/hooks/useLoad'
import { shortDay } from '@/lib/days'
import { entryName, subjectName, whenText } from '@/lib/obligations'

export function DrillsPage() {
  const houses = useLoad(listFacilities())

  return (
    <>
      <PageTop title="Drills" detail="A drill counts for its own shift only.">
        <ButtonLink to="/records">Records</ButtonLink>
        <ButtonLink to="/records/drills/new" variant="default">
          Record a drill
        </ButtonLink>
      </PageTop>
      <Loaded load={houses}>{(loaded) => <Drills houses={loaded} />}</Loaded>
    </>
  )
}

function Drills({ houses }: { houses: Facility[] }) {
  const { chosen, choose } = useChoices()
  const house = chosen('house')
  const load = together(
    useLoad(listOwedDrills(house ?? undefined)),
    useLoad(listDrills(house ?? undefined)),
  )

  return (
    <>
      <HouseFilter
        houses={houses}
        value={house}
        onChange={(id) => choose({ house: id })}
        withAll
      />
      <Loaded load={load}>
        {([owed, drills]) => (
          <>
            <OwedCard owed={owed} />
            <HeldCard drills={drills} />
          </>
        )}
      </Loaded>
    </>
  )
}

function OwedCard({ owed }: { owed: ObligationSummary[] }) {
  return (
    <CardSection title="Shifts that still owe a drill">
      {owed.length === 0 ? (
        <CardText>None. Every shift has its drills recorded.</CardText>
      ) : (
        <CardRows>
          {owed.map((entry) => (
            <CardRow
              key={entry.id}
              title={subjectName(entry)}
              detail={`${entryName(entry)} · ${whenText(entry)}`}
              tags={<StateTag state={entry.state} />}
              action={
                <ButtonLink
                  to={`/records/drills/new?${new URLSearchParams({
                    house: entry.subject.facility?.id ?? '',
                    shift: entry.subject.shift?.id ?? '',
                    kind: /fire/i.test(entry.requirement.name) ? 'fire' : 'disaster',
                  })}`}
                  about={`${entryName(entry)}, ${subjectName(entry)}`}
                >
                  Record it
                </ButtonLink>
              }
            />
          ))}
        </CardRows>
      )}
    </CardSection>
  )
}

function HeldCard({ drills }: { drills: DrillSummary[] }) {
  return (
    <CardSection title="Drills held">
      {drills.length === 0 ? (
        <CardText>No drill is recorded yet.</CardText>
      ) : (
        <CardRows>
          {drills.map(({ id, kind, heldOn, facility, shift, discussionOnly }) => (
            <CardRow
              key={id}
              to={`/records/drills/${id}`}
              title={labelOf(DRILL_KINDS, kind)}
              detail={`${shortDay(heldOn)} · ${facility.name}, ${shift.name} shift`}
              tags={discussionOnly && <Tag>Discussion only</Tag>}
            />
          ))}
        </CardRows>
      )}
    </CardSection>
  )
}
