import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { getComplaint, setComplaintStep, updateComplaint } from '@/api/complaints'
import { listFacilities } from '@/api/facilities'
import type { Complaint, ComplaintStep } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Detail, Details } from '@/components/Details'
import { FilesCard } from '@/components/FilesCard'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RecordForm, TextField } from '@/components/RecordForm'
import { Button } from '@/components/ui/button'
import { StepTag } from '@/features/records/StepTag'
import {
  COMPLAINT_MESSAGES,
  COMPLAINT_SOURCES,
  labelOf,
  nextStep,
  STEPS,
} from '@/features/records/words'
import { nothing, together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { longDay, shortDay } from '@/lib/days'
import { todayAt } from '@/lib/houses'

const COMPLAINTS = '/records/complaints'

export function ComplaintPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const complaint = useLoad(getComplaint(id))
  const load = together(complaint, useLoad(listFacilities()))

  return (
    <>
      <PageTop
        title="Complaint"
        detail={complaint.result?.ok ? complaint.result.data.facility.name : undefined}
      >
        <ButtonLink to={COMPLAINTS}>All complaints</ButtonLink>
        <ButtonLink to={`${COMPLAINTS}/${id}/edit`}>Edit</ButtonLink>
      </PageTop>
      <Loaded load={load} messages={COMPLAINT_MESSAGES}>
        {([loaded, houses]) => (
          <>
            <Details>
              <Detail label="From">{labelOf(COMPLAINT_SOURCES, loaded.receivedFrom)}</Detail>
              <Detail label="Date">{longDay(loaded.receivedOn)}</Detail>
            </Details>
            <StepsCard
              complaint={loaded}
              today={todayAt(houses, loaded.facility.id)}
              onChanged={complaint.replace}
            />
            <FilesCard
              load={nothing(loaded.documents)}
              addTo={`${COMPLAINTS}/${id}/files/new`}
            />
            <ConfirmAction
              label="Remove this complaint"
              question="Remove this complaint?"
              consequence="Do this only for one entered by mistake. It is kept, and leaves every list."
              confirmLabel="Remove"
              workingLabel="Removing…"
              destructive
              request={() => updateComplaint(id, { voided: true })}
              onDone={() => {
                void navigate(COMPLAINTS, { replace: true })
                return 'leaving'
              }}
            />
          </>
        )}
      </Loaded>
    </>
  )
}

interface StepsCardProps {
  complaint: Complaint
  today: string
  onChanged: (complaint: Complaint) => void
}

function StepsCard({ complaint, today, onChanged }: StepsCardProps) {
  const [open, setOpen] = useState<string | null>(null)
  const next = nextStep(complaint)

  return (
    <CardSection title="Steps">
      <CardRows>
        {complaint.steps.map((step) => {
          const label = labelOf(STEPS, step.name)

          return (
            <CardRow
              key={step.name}
              title={label}
              detail={
                step.doneOn
                  ? `Done ${shortDay(step.doneOn)} · Was due ${shortDay(step.dueOn)}`
                  : `Due ${shortDay(step.dueOn)}`
              }
              tags={<StepTag step={step} today={today} />}
              action={
                step.doneOn ? (
                  <ConfirmAction
                    label="Take this back"
                    about={label}
                    question="Take back that it is done?"
                    consequence="The step is open again, with the same due date."
                    confirmLabel="Take it back"
                    request={() => setComplaintStep(complaint.id, step.name, null)}
                    onDone={onChanged}
                  />
                ) : (
                  open !== step.name && (
                    <Button
                      variant={step === next ? 'default' : 'outline'}
                      onClick={() => setOpen(step.name)}
                    >
                      {`Mark done `}
                      <span className="sr-only">{label}</span>
                    </Button>
                  )
                )
              }
            />
          )
        })}
      </CardRows>
      {complaint.steps.map(
        (step) =>
          open === step.name && (
            <CardText key={step.name}>
              <StepForm
                complaint={complaint}
                step={step}
                today={today}
                onChanged={(changed) => {
                  setOpen(null)
                  onChanged(changed)
                }}
                onCancel={() => setOpen(null)}
              />
            </CardText>
          ),
      )}
    </CardSection>
  )
}

interface StepFormProps extends StepsCardProps {
  step: ComplaintStep
  onCancel: () => void
}

function StepForm({ complaint, step, today, onChanged, onCancel }: StepFormProps) {
  const { call } = useSession()
  const label = labelOf(STEPS, step.name)
  const form = useRecordForm({
    initial: { doneOn: today },
    check: (draft) => missing(draft, { doneOn: 'Enter the day it was done.' }),
    send: ({ doneOn }) => call(setComplaintStep(complaint.id, step.name, doneOn)),
    onSaved: onChanged,
  })

  return (
    <RecordForm form={form} onCancel={onCancel} plain>
        <TextField
          form={form}
          name="doneOn"
          type="date"
          max={today}
          label={`${label}: the day it was done`}
        />
    </RecordForm>
  )
}
