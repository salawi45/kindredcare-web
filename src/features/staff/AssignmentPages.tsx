import type { ApiRequest } from '@/api/client'
import { listFacilities } from '@/api/facilities'
import { addToStaffMember, changeOfStaffMember, type StaffMember } from '@/api/staff'
import { listEntries } from '@/api/staffLists'
import { Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { NotFoundPage } from '@/components/NotFoundPage'
import { PageTop } from '@/components/PageTop'
import { RecordForm, SelectField, TextField } from '@/components/RecordForm'
import { useStaffMember } from '@/features/staff/useStaffMember'
import { STAFF_MESSAGES } from '@/features/staff/words'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { today } from '@/lib/days'
import { nameOf } from '@/lib/people'

/** A house or a position someone can be given. */
interface Target {
  id: string
  name: string
  active: boolean
}

/** What the pages of houses and of positions don't share. */
const KINDS = {
  house: {
    noun: 'location',
    label: 'Location',
    choose: 'Choose a location.',
    targets: listFacilities as () => ApiRequest<Target[]>,
    entries: (person: StaffMember) =>
      person.facilityAssignments.map(({ facility, ...dates }) => ({ ...dates, target: facility })),
    add: (staffId: string, target: string, startedOn: string) =>
      addToStaffMember(staffId, 'facility-assignments', { facilityId: target, startedOn }),
    part: 'facility-assignments',
  },
  position: {
    noun: 'position',
    label: 'Position',
    choose: 'Choose a position.',
    targets: () => listEntries('positions') as ApiRequest<Target[]>,
    entries: (person: StaffMember) =>
      person.positionAssignments.map(({ position, ...dates }) => ({ ...dates, target: position })),
    add: (staffId: string, target: string, startedOn: string) =>
      addToStaffMember(staffId, 'position-assignments', { positionId: target, startedOn }),
    part: 'position-assignments',
  },
} as const

type Kind = keyof typeof KINDS

export const NewHousePage = () => <NewAssignmentPage kind="house" />
export const NewPositionPage = () => <NewAssignmentPage kind="position" />
export const EditHousePage = () => <EditAssignmentPage kind="house" />
export const EditPositionPage = () => <EditAssignmentPage kind="position" />

function NewAssignmentPage({ kind }: { kind: Kind }) {
  const { load: staff, person, backTo, goBack } = useStaffMember()
  const load = together(staff, useLoad(KINDS[kind].targets()))

  return (
    <>
      <PageTop
        title={`Add ${KINDS[kind].noun}`}
        detail={person ? `For ${nameOf(person)}` : undefined}
      />
      <Loaded load={load} messages={STAFF_MESSAGES}>
        {([loaded, targets]) => (
          <NewAssignmentForm
            kind={kind}
            person={loaded}
            targets={targets}
            backTo={backTo}
            goBack={goBack}
          />
        )}
      </Loaded>
    </>
  )
}

interface FormProps {
  kind: Kind
  person: StaffMember
  backTo: string
  goBack: () => void
}

function NewAssignmentForm({
  kind,
  person,
  targets,
  backTo,
  goBack,
}: FormProps & { targets: Target[] }) {
  const { call } = useSession()
  const { label, choose, add } = KINDS[kind]
  // The API names the field after what is chosen, and its errors with it.
  const field = kind === 'house' ? 'facilityId' : 'positionId'
  const now = today()
  const form = useRecordForm({
    initial: {
      facilityId: '',
      positionId: '',
      startedOn: person.hireDate > now ? person.hireDate : now,
    },
    check: (draft) => missing(draft, { [field]: choose, startedOn: 'Enter the first day.' }),
    send: (draft) => call(add(person.id, draft[field], draft.startedOn)),
    onSaved: goBack,
  })

  return (
    <RecordForm form={form} cancelTo={backTo}>
      <SelectField
        form={form}
        name={field}
        label={label}
        placeholder="Choose one"
        options={targets
          .filter(({ active }) => active)
          .map(({ id, name }) => ({ value: id, label: name }))}
      />
      <TextField form={form} name="startedOn" type="date" label="First day" />
    </RecordForm>
  )
}

function EditAssignmentPage({ kind }: { kind: Kind }) {
  const { entryId, load, person, backTo, goBack } = useStaffMember()
  const { noun, entries } = KINDS[kind]
  const entry = person && entries(person).find(({ id }) => id === entryId)
  if (person && !entry) return <NotFoundPage />

  return (
    <>
      <PageTop
        title={`Edit ${noun}`}
        heading={entry ? `Edit ${entry.target.name}` : undefined}
        detail={person ? `For ${nameOf(person)}` : undefined}
      />
      <Loaded load={load} messages={STAFF_MESSAGES}>
        {(loaded) =>
          entry && (
            <EditAssignmentForm
              kind={kind}
              person={loaded}
              entry={entry}
              backTo={backTo}
              goBack={goBack}
            />
          )
        }
      </Loaded>
    </>
  )
}

function EditAssignmentForm({
  kind,
  person,
  entry,
  backTo,
  goBack,
}: FormProps & { entry: { id: string; startedOn: string; endedOn: string | null } }) {
  const { call } = useSession()
  const { noun, part } = KINDS[kind]
  const form = useRecordForm({
    initial: { startedOn: entry.startedOn, endedOn: entry.endedOn ?? '' },
    check: (draft) => missing(draft, { startedOn: 'Enter the first day.' }),
    send: (draft) => call(changeOfStaffMember(person.id, part, entry.id, draft)),
    onSaved: goBack,
  })

  return (
    <>
      <RecordForm form={form} cancelTo={backTo}>
        <TextField form={form} name="startedOn" type="date" label="First day" />
        <TextField
          form={form}
          name="endedOn"
          type="date"
          label="Last day"
          hint="Leave it empty while it goes on."
        />
      </RecordForm>
      <ConfirmAction
        label={`Remove this ${noun}`}
        question={`Remove this ${noun}?`}
        consequence="Do this only for one entered by mistake. If it is over, give it a last day instead."
        confirmLabel="Remove"
        workingLabel="Removing…"
        destructive
        request={() => changeOfStaffMember(person.id, part, entry.id, { voided: true })}
        onDone={() => {
          goBack()
          return 'leaving'
        }}
      />
    </>
  )
}
