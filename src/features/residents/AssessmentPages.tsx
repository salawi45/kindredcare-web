import { useNavigate, useParams } from 'react-router'
import {
  addAssessmentDocument,
  createAssessment,
  getAssessment,
  updateAssessment,
} from '@/api/assessments'
import type { Assessment, AssessmentKind, AssessmentOutcomes } from '@/api/planned'
import { listStaff, type StaffMember } from '@/api/staff'
import { Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Detail, Details } from '@/components/Details'
import { FilesCard } from '@/components/FilesCard'
import { NewFileForm } from '@/components/NewFileForm'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { ChipsField, FormPart, RecordForm, SelectField, TextField } from '@/components/RecordForm'
import { useResident } from '@/features/residents/useResident'
import {
  ASSESSMENT_KINDS,
  CARE_LEVELS,
  DECISIONS,
  labelOf,
  MEDICATION,
  RESIDENT_MESSAGES,
} from '@/features/residents/words'
import { nothing, together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { longDay, shortDay } from '@/lib/days'
import { typesByClass } from '@/lib/files'
import { todayAt } from '@/lib/houses'
import { nameOf } from '@/lib/people'

const MESSAGES = { 'not-found': 'This assessment was not found.' }

function useAssessment() {
  const { id = '', assessmentId = '' } = useParams()
  const path = `/residents/${id}/assessments/${assessmentId}`

  return { id, assessmentId, path, load: useLoad(getAssessment(id, assessmentId)) }
}

export function AssessmentPage() {
  const { id, assessmentId, path, load } = useAssessment()
  const navigate = useNavigate()
  const assessment = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Assessment"
        heading={assessment ? labelOf(ASSESSMENT_KINDS, assessment.kind) : undefined}
        detail={assessment && nameOf(assessment.resident)}
      >
        <ButtonLink to={`/residents/${id}`}>Resident</ButtonLink>
        <ButtonLink to={`${path}/edit`}>Edit</ButtonLink>
      </PageTop>
      <Loaded load={load} messages={MESSAGES}>
        {(loaded) => (
          <>
            <Outcomes assessment={loaded} />
            <FilesCard load={nothing(loaded.documents)} addTo={`${path}/files/new`} />
            <ConfirmAction
              label="Remove this assessment"
              question="Remove this assessment?"
              consequence="Do this only for one entered by mistake. It is kept, and leaves every list."
              confirmLabel="Remove"
              workingLabel="Removing…"
              destructive
              request={() => updateAssessment(id, assessmentId, { voided: true })}
              onDone={() => {
                void navigate(`/residents/${id}`, { replace: true })
                return 'leaving'
              }}
            />
          </>
        )}
      </Loaded>
    </>
  )
}

/** Outcomes only. The rest stays on the signed form (hard rule 15). */
function Outcomes({ assessment }: { assessment: Assessment }) {
  return (
    <Details>
      <Detail label="Date">{longDay(assessment.doneOn)}</Detail>
      <Detail label="Done by">{nameOf(assessment.doneBy)}</Detail>
      <Detail label="Level of care">
        {labelOf(CARE_LEVELS, String(assessment.levelOfCare))}
      </Detail>
      <Detail label="Staff awake at night">{assessment.awakeAtNight ? 'Needed' : 'Not needed'}</Detail>
      <Detail label="How medication is taken">{labelOf(MEDICATION, assessment.medication)}</Detail>
      <Detail label="Who decides">{labelOf(DECISIONS, assessment.decisionCapacity)}</Detail>
    </Details>
  )
}

export function NewAssessmentPage() {
  const { id = '' } = useParams()
  const load = together(useResident(id), useLoad(listStaff()))

  return (
    <>
      <PageTop
        title="Add assessment"
        detail={load.result?.ok ? nameOf(load.result.data[0][0]) : undefined}
      />
      <Loaded load={load} messages={RESIDENT_MESSAGES}>
        {([[resident, houses], staff]) => (
          <AssessmentForm
            residentId={id}
            staff={staff}
            today={todayAt(houses, resident.openStay?.facility.id)}
          />
        )}
      </Loaded>
    </>
  )
}

export function EditAssessmentPage() {
  const { id, assessmentId } = useAssessment()
  const load = together(
    useLoad(getAssessment(id, assessmentId)),
    useResident(id),
    useLoad(listStaff()),
  )

  return (
    <>
      <PageTop
        title="Edit assessment"
        detail={load.result?.ok ? nameOf(load.result.data[0].resident) : undefined}
      />
      <Loaded load={load} messages={MESSAGES}>
        {([assessment, [, houses], staff]) => (
          <AssessmentForm
            residentId={id}
            assessment={assessment}
            staff={staff}
            today={todayAt(houses)}
          />
        )}
      </Loaded>
    </>
  )
}

interface AssessmentFormProps {
  residentId: string
  staff: StaffMember[]
  today: string
  /** The one to edit. Without it, the form adds one. */
  assessment?: Assessment
}

function AssessmentForm({ residentId, staff, today, assessment }: AssessmentFormProps) {
  const { call } = useSession()
  const navigate = useNavigate()
  const path = `/residents/${residentId}`
  const form = useRecordForm({
    initial: {
      kind: (assessment?.kind ?? '') as string,
      doneOn: assessment?.doneOn ?? today,
      doneById: assessment?.doneBy.id ?? '',
      levelOfCare: String(assessment?.levelOfCare ?? ''),
      awakeAtNight: assessment ? (assessment.awakeAtNight ? 'yes' : 'no') : '',
      medication: (assessment?.medication ?? '') as string,
      decisionCapacity: (assessment?.decisionCapacity ?? '') as string,
    },
    check: (draft) =>
      missing(draft, {
        kind: 'Choose what kind of assessment.',
        doneOn: 'Enter a date.',
        doneById: 'Choose who did it.',
        levelOfCare: 'Choose a level.',
        awakeAtNight: 'Choose yes or no.',
        medication: 'Choose how medication is taken.',
        decisionCapacity: 'Choose who decides.',
      }),
    send: (draft) => {
      const change = {
        kind: draft.kind as AssessmentKind,
        doneOn: draft.doneOn,
        doneById: draft.doneById,
        levelOfCare: Number(draft.levelOfCare) as AssessmentOutcomes['levelOfCare'],
        awakeAtNight: draft.awakeAtNight === 'yes',
        medication: draft.medication as AssessmentOutcomes['medication'],
        decisionCapacity: draft.decisionCapacity as AssessmentOutcomes['decisionCapacity'],
      }

      return call(
        assessment
          ? updateAssessment(residentId, assessment.id, change)
          : createAssessment(residentId, change),
      )
    },
    onSaved: ({ id }) => void navigate(`${path}/assessments/${id}`, { replace: true }),
  })

  return (
    <RecordForm form={form} cancelTo={assessment ? `${path}/assessments/${assessment.id}` : path}>
      <FormPart title="The assessment">
        <SelectField
          form={form}
          name="kind"
          label="Kind"
          placeholder="Choose one"
          options={ASSESSMENT_KINDS}
        />
        <TextField form={form} name="doneOn" type="date" max={today} label="Date" />
        <SelectField
          form={form}
          name="doneById"
          label="Done by"
          placeholder="Choose one"
          options={staff
            .filter(({ id, status }) => status === 'active' || id === assessment?.doneBy.id)
            .map((person) => ({ value: person.id, label: nameOf(person) }))}
        />
      </FormPart>
      <FormPart title="What came out of it">
        <p className="text-muted-foreground">
          The outcomes only. Everything else stays on the signed form, added on the next page.
        </p>
        <ChipsField form={form} name="levelOfCare" label="Level of care" options={CARE_LEVELS} />
        <ChipsField
          form={form}
          name="awakeAtNight"
          label="Staff awake at night"
          options={[
            { value: 'yes', label: 'Needed' },
            { value: 'no', label: 'Not needed' },
          ]}
        />
        <ChipsField
          form={form}
          name="medication"
          label="How medication is taken"
          options={MEDICATION}
        />
        <ChipsField form={form} name="decisionCapacity" label="Who decides" options={DECISIONS} />
      </FormPart>
    </RecordForm>
  )
}

export function NewAssessmentFilePage() {
  const { id, assessmentId, path, load } = useAssessment()
  const assessment = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Add file"
        detail={
          assessment &&
          `${labelOf(ASSESSMENT_KINDS, assessment.kind)} of ${shortDay(assessment.doneOn)}, ${nameOf(assessment.resident)}`
        }
      />
      <Loaded load={load} messages={MESSAGES}>
        {() => (
          <NewFileForm
            offer={(types) =>
              typesByClass(
                types.filter(({ name }) => /assessment/i.test(name)),
                'resident',
                [{ label: 'Health file', accessClass: 'resident_health' }],
              )
            }
            firstChosen
            request={(document) => addAssessmentDocument(id, assessmentId, document)}
            backTo={path}
          />
        )}
      </Loaded>
    </>
  )
}
