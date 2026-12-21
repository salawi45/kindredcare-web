import { useNavigate, useParams } from 'react-router'
import type { Violation } from '@/api/client'
import { addDrillDocument, createDrill, getDrill, updateDrill } from '@/api/drills'
import { listFacilities, type Facility } from '@/api/facilities'
import type { Drill, DrillKind } from '@/api/planned'
import { listShifts } from '@/api/shifts'
import { listStaff, type StaffMember } from '@/api/staff'
import { Loaded } from '@/components/CardSection'
import { NewFileForm } from '@/components/NewFileForm'
import { PageTop } from '@/components/PageTop'
import {
  CheckListField,
  ChipsField,
  FormPart,
  RecordForm,
  SelectField,
  TextAreaField,
  TextField,
} from '@/components/RecordForm'
import { DRILL_KINDS, DRILL_MESSAGES, labelOf } from '@/features/records/words'
import { useChoices } from '@/hooks/useChoices'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm, type RecordFormState } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { shortDay } from '@/lib/days'
import { typesByClass } from '@/lib/files'
import { hoursOf } from '@/lib/hours'
import { activeHouses, todayAt } from '@/lib/houses'
import { nameOf } from '@/lib/people'

const DRILLS = '/records/drills'
const NO_NAMES = "Don't name a resident."

export function NewDrillPage() {
  const load = together(useLoad(listFacilities()), useLoad(listStaff()))

  return (
    <>
      <PageTop title="Record a drill" detail="The signed page is added on the next page." />
      <Loaded load={load}>
        {([houses, staff]) => <DrillForm houses={houses} staff={staff} />}
      </Loaded>
    </>
  )
}

export function EditDrillPage() {
  const { id = '' } = useParams()
  const load = together(
    useLoad(getDrill(id)),
    useLoad(listFacilities()),
    useLoad(listStaff()),
  )

  return (
    <>
      <PageTop title="Edit drill" />
      <Loaded load={load} messages={DRILL_MESSAGES}>
        {([drill, houses, staff]) => <DrillForm drill={drill} houses={houses} staff={staff} />}
      </Loaded>
    </>
  )
}

const LIVE = 'live'
const DISCUSSION = 'discussion'

interface DrillFormProps {
  drill?: Drill
  houses: Facility[]
  staff: StaffMember[]
}

type Draft = ReturnType<typeof draftOf>

function draftOf(drill: Drill | undefined, chosen: (name: string) => string | null, today: string) {
  return {
    facilityId: drill?.facility.id ?? chosen('house') ?? '',
    facilityShiftId: drill?.shift.id ?? chosen('shift') ?? '',
    heldOn: drill?.heldOn ?? today,
    kind: drill?.kind ?? chosen('kind') ?? '',
    how: drill?.discussionOnly ? DISCUSSION : LIVE,
    discussionReason: drill?.discussionReason ?? '',
    participantIds: drill?.participants.map(({ id }) => id) ?? [],
    residentCount: String(drill?.residentCount ?? ''),
    scenario: drill?.scenario ?? '',
    steps: drill?.steps ?? '',
    workedWell: drill?.workedWell ?? '',
    didNotWork: drill?.didNotWork ?? '',
    improvements: drill?.improvements ?? '',
  }
}

function check(draft: Draft): Violation[] {
  const problems = missing(draft, {
    facilityId: 'Choose a location.',
    ...(draft.facilityId && { facilityShiftId: 'Choose a shift.' }),
    heldOn: 'Enter the day of the drill.',
    kind: 'Choose what kind of drill.',
    ...(draft.how === DISCUSSION && { discussionReason: 'Say why nobody was moved.' }),
    participantIds: 'Choose who took part.',
    scenario: 'Describe the scenario.',
    steps: 'Say what was done.',
    workedWell: 'Say what worked.',
    didNotWork: 'Say what did not work, or "Nothing".',
    improvements: 'Say what to improve, or "Nothing".',
  })
  if (!/^\d{1,2}$/.test(draft.residentCount.trim())) {
    problems.push({ field: 'residentCount', message: 'Enter how many residents there were.' })
  }

  return problems
}

function DrillForm({ drill, houses, staff }: DrillFormProps) {
  const { call } = useSession()
  const navigate = useNavigate()
  const { chosen } = useChoices()
  const today = todayAt(houses)
  const offered = houses.filter(({ id, active }) => active || id === drill?.facility.id)
  const form = useRecordForm({
    initial: draftOf(drill, chosen, today),
    check,
    send: (draft) => {
      const { how, residentCount, discussionReason, kind } = draft
      const change = {
        facilityShiftId: draft.facilityShiftId,
        heldOn: draft.heldOn,
        participantIds: draft.participantIds,
        scenario: draft.scenario,
        steps: draft.steps,
        workedWell: draft.workedWell,
        didNotWork: draft.didNotWork,
        improvements: draft.improvements,
        kind: kind as DrillKind,
        discussionOnly: how === DISCUSSION,
        discussionReason: how === DISCUSSION ? discussionReason : null,
        residentCount: Number(residentCount),
      }

      return call(drill ? updateDrill(drill.id, change) : createDrill(change))
    },
    onSaved: ({ id }) => void navigate(`${DRILLS}/${id}`, { replace: true }),
  })
  const { facilityId, how } = form.draft
  const withHouse: RecordFormState<Draft> = {
    ...form,
    set: (name, value) => {
      form.set(name, value)
      // A shift belongs to one location.
      if (name === 'facilityId') form.set('facilityShiftId', '')
    },
  }

  return (
    <RecordForm
      form={form}
      cancelTo={drill ? `${DRILLS}/${drill.id}` : DRILLS}
      saveLabel={drill ? 'Save' : 'Record it'}
    >
      <FormPart title="Which drill">
        <ChipsField
          form={withHouse}
          name="facilityId"
          label="Location"
          options={(offered.length > 0 ? offered : activeHouses(houses)).map(({ id, name }) => ({
            value: id,
            label: name,
          }))}
        />
        <ShiftField form={form} houseId={facilityId} />
        <TextField form={form} name="heldOn" type="date" max={today} label="Date" />
        <ChipsField form={form} name="kind" label="Kind" options={DRILL_KINDS} />
        <ChipsField
          form={form}
          name="how"
          label="How it was held"
          options={[
            { value: LIVE, label: 'Live' },
            { value: DISCUSSION, label: 'Discussion only' },
          ]}
        />
        {how === DISCUSSION && (
          <TextAreaField
            form={form}
            name="discussionReason"
            label="Why nobody was moved"
            hint={`Only when moving residents would harm them. ${NO_NAMES}`}
            rows={2}
          />
        )}
      </FormPart>
      <FormPart title="Who was there">
        <CheckListField
          form={form}
          name="participantIds"
          label="Staff who took part"
          options={staff
            .filter(
              ({ id, status }) => status === 'active' || form.draft.participantIds.includes(id),
            )
            .map((person) => ({ value: person.id, label: nameOf(person) }))}
        />
        <TextField
          form={form}
          name="residentCount"
          type="number"
          label="Number of residents"
          hint="Only how many."
        />
      </FormPart>
      <FormPart title="What happened">
        <TextAreaField form={form} name="scenario" label="Scenario" hint={NO_NAMES} rows={2} />
        <TextAreaField form={form} name="steps" label="Steps taken" rows={3} />
        <TextAreaField form={form} name="workedWell" label="What worked" rows={2} />
        <TextAreaField form={form} name="didNotWork" label="What didn't" rows={2} />
        <TextAreaField form={form} name="improvements" label="Improvements" rows={2} />
      </FormPart>
    </RecordForm>
  )
}

/** The shifts of the chosen location. */
function ShiftField({ form, houseId }: { form: RecordFormState<Draft>; houseId: string }) {
  const { result } = useLoad(houseId ? listShifts(houseId) : null)
  const shifts = result?.ok ? result.data : []

  return (
    <SelectField
      form={form}
      name="facilityShiftId"
      label="Shift"
      hint={
        !houseId
          ? 'Choose a location first.'
          : result?.ok === false
            ? "The shifts can't be shown right now."
            : undefined
      }
      placeholder="Choose one"
      options={shifts
        .filter(({ id, active }) => active || id === form.draft.facilityShiftId)
        .map((shift) => ({ value: shift.id, label: `${shift.name}, ${hoursOf(shift)}` }))}
    />
  )
}

export function NewDrillFilePage() {
  const { id = '' } = useParams()
  const load = useLoad(getDrill(id))
  const drill = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Add file"
        detail={
          drill &&
          `${labelOf(DRILL_KINDS, drill.kind)}, ${drill.facility.name}, ${shortDay(drill.heldOn)}`
        }
      />
      <Loaded load={load} messages={DRILL_MESSAGES}>
        {() => (
          <NewFileForm
            offer={(types) => typesByClass(types, 'drill', [{ label: 'Drills', accessClass: 'staff_file' }])}
            firstChosen
            request={(document) => addDrillDocument(id, document)}
            backTo={`${DRILLS}/${id}`}
          />
        )}
      </Loaded>
    </>
  )
}
