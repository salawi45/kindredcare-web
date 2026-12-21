import { useNavigate, useParams } from 'react-router'
import { getDrill, updateDrill } from '@/api/drills'
import type { Drill } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Detail, Details } from '@/components/Details'
import { FilesCard } from '@/components/FilesCard'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { StateTag } from '@/components/StateTag'
import { DRILL_KINDS, DRILL_MESSAGES, labelOf } from '@/features/records/words'
import { nothing, useLoad } from '@/hooks/useLoad'
import { longDay } from '@/lib/days'
import { entryName, subjectName, whenText } from '@/lib/obligations'
import { nameOf } from '@/lib/people'
import { listOf } from '@/lib/words'

const DRILLS = '/records/drills'

export function DrillPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const load = useLoad(getDrill(id))
  const drill = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Drill"
        heading={drill ? labelOf(DRILL_KINDS, drill.kind) : undefined}
        detail={drill && `${drill.facility.name}, ${drill.shift.name} shift`}
      >
        <ButtonLink to={DRILLS}>All drills</ButtonLink>
        <ButtonLink to={`${DRILLS}/${id}/edit`}>Edit</ButtonLink>
      </PageTop>
      <Loaded load={load} messages={DRILL_MESSAGES}>
        {(loaded) => (
          <>
            <DrillDetails drill={loaded} />
            <FilesCard load={nothing(loaded.documents)} addTo={`${DRILLS}/${id}/files/new`} />
            <EntryCard drill={loaded} />
            <ConfirmAction
              label="Remove this drill"
              question="Remove this drill?"
              consequence="Do this only for one entered by mistake. It is kept, and leaves every list."
              confirmLabel="Remove"
              workingLabel="Removing…"
              destructive
              request={() => updateDrill(id, { voided: true })}
              onDone={() => {
                void navigate(DRILLS, { replace: true })
                return 'leaving'
              }}
            />
          </>
        )}
      </Loaded>
    </>
  )
}

function DrillDetails({ drill }: { drill: Drill }) {
  return (
    <Details>
      <Detail label="Date">{longDay(drill.heldOn)}</Detail>
      <Detail label="How">
        {drill.discussionOnly ? `Discussion only. ${drill.discussionReason ?? ''}` : 'Live'}
      </Detail>
      <Detail label="Staff who took part">{listOf(drill.participants.map(nameOf))}</Detail>
      <Detail label="Residents">{drill.residentCount}</Detail>
      <Detail label="Scenario">{drill.scenario}</Detail>
      <Detail label="Steps taken">{drill.steps}</Detail>
      <Detail label="What worked">{drill.workedWell}</Detail>
      <Detail label="What didn't">{drill.didNotWork}</Detail>
      <Detail label="Improvements">{drill.improvements}</Detail>
    </Details>
  )
}

/** The entry it belongs to. A person marks that done, never the drill (D-047). */
function EntryCard({ drill: { entry } }: { drill: Drill }) {
  if (entry === null) return null

  return (
    <CardSection title="Counts for">
      <CardRows>
        <CardRow
          to={`/compliance/entries/${entry.id}`}
          title={entryName(entry)}
          detail={`${subjectName(entry)} · ${whenText(entry)}`}
          tags={<StateTag state={entry.state} />}
        />
      </CardRows>
      {entry.doneOn === null && (
        <CardText>
          <p>Recording a drill doesn't mark it done. Open it to do that.</p>
        </CardText>
      )}
    </CardSection>
  )
}
