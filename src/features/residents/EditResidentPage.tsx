import { useNavigate, useParams } from 'react-router'
import { getResident, updateResident, type Resident } from '@/api/residents'
import { Loaded } from '@/components/CardSection'
import { PageHeading } from '@/components/PageHeading'
import { RecordForm, TextField } from '@/components/RecordForm'
import { RESIDENT_MESSAGES } from '@/features/residents/words'
import { useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { nameOf } from '@/lib/people'

export function EditResidentPage() {
  const { id = '' } = useParams()
  const load = useLoad(getResident(id))

  return (
    <>
      <PageHeading title="Edit resident">
        {load.result?.ok && `Edit ${nameOf(load.result.data)}`}
      </PageHeading>
      <Loaded load={load} messages={RESIDENT_MESSAGES}>
        {(resident) => <EditForm resident={resident} />}
      </Loaded>
    </>
  )
}

function EditForm({ resident }: { resident: Resident }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const backTo = `/residents/${resident.id}`
  const form = useRecordForm({
    initial: {
      firstName: resident.firstName,
      lastName: resident.lastName,
      preferredName: resident.preferredName ?? '',
      dateOfBirth: resident.dateOfBirth,
    },
    check: (draft) =>
      missing(draft, {
        firstName: 'Enter a first name.',
        lastName: 'Enter a last name.',
        dateOfBirth: 'Enter a date of birth.',
      }),
    send: (draft) => call(updateResident(resident.id, draft)),
    onSaved: () => void navigate(backTo, { replace: true }),
  })

  return (
    <RecordForm form={form} cancelTo={backTo} messages={RESIDENT_MESSAGES}>
      <div className="grid gap-5 md:grid-cols-2">
        <TextField form={form} name="firstName" label="First name" />
        <TextField form={form} name="lastName" label="Last name" />
      </div>
      <TextField form={form} name="preferredName" label="Preferred name (optional)" />
      <TextField form={form} name="dateOfBirth" type="date" label="Date of birth" />
    </RecordForm>
  )
}
