import { useState } from 'react'
import type { Failure } from '@/api/client'
import { listInspections } from '@/api/inspections'
import { proveObligation } from '@/api/obligations'
import type { InspectionSummary, Obligation } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { FailureNotice } from '@/components/FailureNotice'
import { FileRow } from '@/components/FilesCard'
import { ButtonLink } from '@/components/PageTop'
import { RecordForm, SelectField } from '@/components/RecordForm'
import { Button } from '@/components/ui/button'
import { verdictText } from '@/features/compliance/words'
import { useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'
import { shortDay } from '@/lib/days'
import { listOf } from '@/lib/words'

interface ProofCardProps {
  entry: Obligation
  onChanged: (entry: Obligation) => void
}

/** The files of an entry, its drills, and the inspection that proves it. None marks it done (D-047). */
export function ProofCard({ entry, onChanged }: ProofCardProps) {
  const { id, documents, drills, provenBy, requirement, subject } = entry
  const [choosing, setChoosing] = useState(false)
  const ofHouse = subject.facility !== null
  const isEmpty = documents.length === 0 && drills.length === 0 && !provenBy

  return (
    <CardSection
      title="Files"
      action={<ButtonLink to={`/compliance/entries/${id}/files/new`}>Add file</ButtonLink>}
    >
      {isEmpty && (
        <CardText>
          <p className="font-semibold">No file attached</p>
          {requirement.documentTypes.length > 0 && (
            <p className="text-muted-foreground">
              {`Asked for: ${listOf(requirement.documentTypes.map(({ name }) => name))}.`}
            </p>
          )}
        </CardText>
      )}
      {!isEmpty && (
        <CardRows>
          {provenBy && <InspectionRow entry={entry} inspection={provenBy} onChanged={onChanged} />}
          {drills.map((drill) => (
            <CardRow
              key={drill.id}
              to={`/records/drills/${drill.id}`}
              title={`Drill of ${shortDay(drill.heldOn)}`}
              detail={drill.discussionOnly ? 'Discussion only' : 'Live'}
            />
          ))}
          {documents.map((file) => (
            <FileRow key={file.id} file={file} />
          ))}
        </CardRows>
      )}
      {ofHouse && !provenBy && (
        <CardText>
          {choosing ? (
            <ChooseInspection
              entry={entry}
              facilityId={subject.facility!.id}
              onChanged={(next) => {
                setChoosing(false)
                onChanged(next)
              }}
              onCancel={() => setChoosing(false)}
            />
          ) : (
            <Button variant="outline" onClick={() => setChoosing(true)}>
              Use a logged inspection
            </Button>
          )}
        </CardText>
      )}
    </CardSection>
  )
}

interface InspectionRowProps extends ProofCardProps {
  inspection: InspectionSummary
}

function InspectionRow({ entry, inspection, onChanged }: InspectionRowProps) {
  const { call } = useSession()
  const [working, submit] = useSubmit()
  const [failure, setFailure] = useState<Failure | null>(null)

  function stopUsing() {
    setFailure(null)
    void submit(
      () => call(proveObligation(entry.id, null)),
      (result) => {
        if (result.ok) onChanged(result.data)
        else setFailure(result.failure)
      },
    )
  }

  return (
    <>
      <CardRow
        title={`Inspection: ${inspection.subject}`}
        detail={`${shortDay(inspection.inspectedOn)} · ${inspection.inspector} · ${verdictText(inspection.verdict)}`}
        action={
          <>
            <ButtonLink to={`/compliance/inspections/${inspection.id}`} about={inspection.subject}>
              Open
            </ButtonLink>
            <Button variant="ghost" working={working && 'Removing…'} onClick={stopUsing}>
              Don't use it here
            </Button>
          </>
        }
      />
      {failure && (
        <li className="px-5 py-4">
          <FailureNotice failure={failure} onRetry={stopUsing} />
        </li>
      )}
    </>
  )
}

interface ChooseInspectionProps extends ProofCardProps {
  facilityId: string
  onCancel: () => void
}

function ChooseInspection({ entry, facilityId, onChanged, onCancel }: ChooseInspectionProps) {
  const load = useLoad(listInspections(facilityId))

  return (
    <Loaded load={load}>
      {(inspections) =>
        inspections.length === 0 ? (
          <p>No inspection is logged for this location.</p>
        ) : (
          <InspectionForm
            entry={entry}
            inspections={inspections}
            onChanged={onChanged}
            onCancel={onCancel}
          />
        )
      }
    </Loaded>
  )
}

function InspectionForm({
  entry,
  inspections,
  onChanged,
  onCancel,
}: Omit<ChooseInspectionProps, 'facilityId'> & { inspections: InspectionSummary[] }) {
  const { call } = useSession()
  const form = useRecordForm({
    initial: { inspectionId: '' },
    check: (draft) => missing(draft, { inspectionId: 'Choose an inspection.' }),
    send: ({ inspectionId }) => call(proveObligation(entry.id, inspectionId)),
    onSaved: onChanged,
  })

  return (
    <RecordForm form={form} saveLabel="Use it" onCancel={onCancel} plain>
        <div className="max-w-2xl">
          <SelectField
            form={form}
            name="inspectionId"
            label="Inspection"
            hint="Its report counts as the proof. The item stays open until someone marks it done."
            placeholder="Choose one"
            options={inspections.map(({ id, subject, inspectedOn, inspector }) => ({
              value: id,
              label: `${shortDay(inspectedOn)}: ${subject}, ${inspector}`,
            }))}
          />
        </div>
    </RecordForm>
  )
}
