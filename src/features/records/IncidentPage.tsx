import { useNavigate, useParams } from 'react-router'
import {
  addIncidentNotice,
  getIncident,
  updateIncident,
  voidIncidentNotice,
} from '@/api/incidents'
import type { Incident, IncidentRecipient } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Detail, Details } from '@/components/Details'
import { FileRow } from '@/components/FilesCard'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RecordForm, SelectField, TextField } from '@/components/RecordForm'
import { ReportTag } from '@/features/records/ReportTag'
import { INCIDENT_KINDS, INCIDENT_MESSAGES, labelOf, RECIPIENTS } from '@/features/records/words'
import { useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { hoursFromNow, momentForInput, momentFromInput, momentText } from '@/lib/days'

const INCIDENTS = '/records/incidents'

export function IncidentPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const load = useLoad(getIncident(id))
  const incident = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Incident"
        heading={incident ? labelOf(INCIDENT_KINDS, incident.kind) : undefined}
        detail={incident?.facility.name}
        tags={incident && <ReportTag incident={incident} />}
      >
        <ButtonLink to={INCIDENTS}>All incidents</ButtonLink>
        <ButtonLink to={`${INCIDENTS}/${id}/edit`}>Edit</ButtonLink>
      </PageTop>
      <Loaded load={load} messages={INCIDENT_MESSAGES}>
        {(loaded) => (
          <>
            <IncidentDetails incident={loaded} />
            <ReportCard incident={loaded} />
            <ToldCard incident={loaded} onChanged={load.replace} />
            <ConfirmAction
              label="Remove this incident"
              question="Remove this incident?"
              consequence="Do this only for one entered by mistake. It is kept, and leaves every list."
              confirmLabel="Remove"
              workingLabel="Removing…"
              destructive
              request={() => updateIncident(id, { voided: true })}
              onDone={() => {
                void navigate(INCIDENTS, { replace: true })
                return 'leaving'
              }}
            />
          </>
        )}
      </Loaded>
    </>
  )
}

function IncidentDetails({ incident }: { incident: Incident }) {
  const { happenedAt, knownAt, reportDueAt, reportedAt } = incident

  return (
    <Details>
      <Detail label="When it happened">{momentText(happenedAt)}</Detail>
      <Detail label="When it was learned">{momentText(knownAt)}</Detail>
      <Detail label="Report due">
        {`${momentText(reportDueAt)}${reportedAt === null ? `, ${hoursFromNow(reportDueAt)}` : ''}`}
      </Detail>
      {reportedAt !== null && <Detail label="Report added">{momentText(reportedAt)}</Detail>}
    </Details>
  )
}

function ReportCard({ incident: { id, documents } }: { incident: Incident }) {
  return (
    <CardSection
      title="Report"
      action={<ButtonLink to={`${INCIDENTS}/${id}/files/new`}>Add file</ButtonLink>}
    >
      <CardText>
        <p>The story stays in the uploaded report.</p>
      </CardText>
      {documents.length > 0 && (
        <CardRows>
          {documents.map((file) => (
            <FileRow key={file.id} file={file} />
          ))}
        </CardRows>
      )}
    </CardSection>
  )
}

interface ToldCardProps {
  incident: Incident
  onChanged: (incident: Incident) => void
}

/** Who was told, and when. The app never tells anyone itself. */
function ToldCard({ incident, onChanged }: ToldCardProps) {
  const { id, told } = incident

  return (
    <CardSection title="Who was told">
      {told.length > 0 && (
        <CardRows>
          {told.map(({ id: noticeId, recipient, toldAt }) => (
            <CardRow
              key={noticeId}
              title={labelOf(RECIPIENTS, recipient)}
              detail={momentText(toldAt)}
              action={
                <ConfirmAction
                  label="Remove"
                  about={labelOf(RECIPIENTS, recipient)}
                  question="Remove this line?"
                  consequence="Do this only for one entered by mistake."
                  confirmLabel="Remove"
                  workingLabel="Removing…"
                  request={() => voidIncidentNotice(id, noticeId)}
                  onDone={onChanged}
                />
              }
            />
          ))}
        </CardRows>
      )}
      <CardText>
        <ToldForm incident={incident} onChanged={onChanged} />
      </CardText>
    </CardSection>
  )
}

function ToldForm({ incident, onChanged }: ToldCardProps) {
  const { call } = useSession()
  const form = useRecordForm({
    initial: { recipient: '', toldAt: momentForInput() },
    check: (draft) =>
      missing(draft, { recipient: 'Choose who was told.', toldAt: 'Enter a day and a time.' }),
    send: ({ recipient, toldAt }) =>
      call(
        addIncidentNotice(incident.id, {
          recipient: recipient as IncidentRecipient,
          toldAt: momentFromInput(toldAt),
        }),
      ),
    onSaved: (next) => {
      onChanged(next)
      return 'staying'
    },
  })

  return (
    <RecordForm form={form} saveLabel="Add" plain>
      <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
        <SelectField
          form={form}
          name="recipient"
          label="Told"
          placeholder="Choose one"
          options={RECIPIENTS}
        />
        <TextField form={form} name="toldAt" type="datetime-local" label="When" />
      </div>
    </RecordForm>
  )
}
