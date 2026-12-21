import { updateStaffMember, type StaffMember } from '@/api/staff'
import { Loaded } from '@/components/CardSection'
import { PageHeading } from '@/components/PageHeading'
import { RecordForm, TextField } from '@/components/RecordForm'
import { useStaffMember } from '@/features/staff/useStaffMember'
import { STAFF_MESSAGES } from '@/features/staff/words'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { nameOf } from '@/lib/people'

export function EditStaffPage() {
  const { load, person, backTo, goBack } = useStaffMember()

  return (
    <>
      <PageHeading title="Edit staff member">{person && `Edit ${nameOf(person)}`}</PageHeading>
      <Loaded load={load} messages={STAFF_MESSAGES}>
        {(loaded) => <EditForm person={loaded} backTo={backTo} goBack={goBack} />}
      </Loaded>
    </>
  )
}

interface EditFormProps {
  person: StaffMember
  backTo: string
  goBack: () => void
}

function EditForm({ person, backTo, goBack }: EditFormProps) {
  const { call } = useSession()
  const form = useRecordForm({
    initial: {
      firstName: person.firstName,
      lastName: person.lastName,
      workEmail: person.workEmail ?? '',
      workPhone: person.workPhone ?? '',
      hireDate: person.hireDate,
    },
    check: (draft) =>
      missing(draft, {
        firstName: 'Enter a first name.',
        lastName: 'Enter a last name.',
        hireDate: 'Enter a hire date.',
      }),
    send: (draft) => call(updateStaffMember(person.id, draft)),
    onSaved: goBack,
  })

  return (
    <RecordForm form={form} cancelTo={backTo} messages={STAFF_MESSAGES}>
      <div className="grid gap-5 md:grid-cols-2">
        <TextField form={form} name="firstName" label="First name" />
        <TextField form={form} name="lastName" label="Last name" />
      </div>
      <TextField form={form} name="workEmail" type="email" label="Work email (optional)" />
      <TextField form={form} name="workPhone" type="tel" label="Work phone (optional)" />
      <TextField
        form={form}
        name="hireDate"
        type="date"
        label="Hire date"
        hint="Dates counted from the hire date move with it."
      />
    </RecordForm>
  )
}
