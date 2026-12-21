import { useNavigate, useParams } from 'react-router'
import { getInspection, updateInspection } from '@/api/inspections'
import type { Inspection } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Detail, Details } from '@/components/Details'
import { FilesCard } from '@/components/FilesCard'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { StateTag } from '@/components/StateTag'
import { INSPECTION_MESSAGES, verdictText } from '@/features/compliance/words'
import { useLoad } from '@/hooks/useLoad'
import { longDay } from '@/lib/days'
import { entryName, subjectName, whenText } from '@/lib/obligations'

const LOG = '/compliance/inspections'

export function InspectionPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const load = useLoad(getInspection(id))

  return (
    <>
      <PageTop
        title="Inspection"
        heading={load.result?.ok ? load.result.data.subject : undefined}
      >
        <ButtonLink to={LOG}>Inspection log</ButtonLink>
        <ButtonLink to={`${LOG}/${id}/edit`}>Edit</ButtonLink>
      </PageTop>
      <Loaded load={load} messages={INSPECTION_MESSAGES}>
        {(inspection) => (
          <>
            <Details>
              <Detail label="Location">{inspection.facility.name}</Detail>
              <Detail label="Date">{longDay(inspection.inspectedOn)}</Detail>
              <Detail label="Who came">{inspection.inspector}</Detail>
              <Detail label="Verdict on the report">{verdictText(inspection.verdict)}</Detail>
            </Details>
            <FilesCard
              load={{
                result: { ok: true, data: inspection.documents },
                retry: load.retry,
              }}
              addTo={`${LOG}/${id}/files/new`}
            />
            <ProvesCard inspection={inspection} />
            <ConfirmAction
              label="Remove from the log"
              question="Remove this inspection from the log?"
              consequence="Do this only for one entered by mistake. It is kept, and leaves every list."
              confirmLabel="Remove"
              workingLabel="Removing…"
              destructive
              request={() => updateInspection(id, { voided: true })}
              onDone={() => {
                void navigate(LOG, { replace: true })
                return 'leaving'
              }}
            />
          </>
        )}
      </Loaded>
    </>
  )
}

function ProvesCard({ inspection: { proves } }: { inspection: Inspection }) {
  return (
    <CardSection title="Used as proof for">
      {proves.length === 0 ? (
        <CardText>
          Nothing yet. On an entry of this location, choose “Use a logged inspection”.
        </CardText>
      ) : (
        <CardRows>
          {proves.map((entry) => (
            <CardRow
              key={entry.id}
              to={`/compliance/entries/${entry.id}`}
              title={entryName(entry)}
              detail={`${subjectName(entry)} · ${whenText(entry)}`}
              tags={<StateTag state={entry.state} />}
            />
          ))}
        </CardRows>
      )}
    </CardSection>
  )
}
