import { addToStaffMember, changeOfStaffMember, type Certification } from '@/api/staff'
import { listEntries, type ListEntry } from '@/api/staffLists'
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
import { nameOf } from '@/lib/people'

export function NewCertificationPage() {
  const { load: staff, person, backTo, goBack } = useStaffMember()
  const load = together(staff, useLoad(listEntries('certification-types')))

  return (
    <>
      <PageTop
        title="Add certification"
        detail={person ? `For ${nameOf(person)}` : undefined}
      />
      <Loaded load={load} messages={STAFF_MESSAGES}>
        {([{ id }, types]) => (
          <NewCertificationForm staffId={id} types={types} backTo={backTo} goBack={goBack} />
        )}
      </Loaded>
    </>
  )
}

interface FormProps {
  staffId: string
  backTo: string
  goBack: () => void
}

function NewCertificationForm({
  staffId,
  types,
  backTo,
  goBack,
}: FormProps & { types: ListEntry[] }) {
  const { call } = useSession()
  const form = useRecordForm({
    initial: { certificationTypeId: '', issuedOn: '', expiresOn: '' },
    check: (draft) => missing(draft, { certificationTypeId: 'Choose a certification.' }),
    send: ({ certificationTypeId, issuedOn, expiresOn }) =>
      call(
        addToStaffMember(staffId, 'certifications', {
          certificationTypeId,
          issuedOn: issuedOn || null,
          expiresOn: expiresOn || null,
        }),
      ),
    onSaved: goBack,
  })

  return (
    <RecordForm form={form} cancelTo={backTo}>
      <SelectField
        form={form}
        name="certificationTypeId"
        label="Certification"
        hint="A renewal is added as a new one, so the earlier dates are kept."
        placeholder="Choose one"
        options={types
          .filter(({ active }) => active)
          .map(({ id, name }) => ({ value: id, label: name }))}
      />
      <TextField form={form} name="issuedOn" type="date" label="Effective date" />
      <TextField form={form} name="expiresOn" type="date" label="Expiry date" />
    </RecordForm>
  )
}

export function EditCertificationPage() {
  const { id, entryId, load, person, backTo, goBack } = useStaffMember()
  const entry = person?.certifications.find((item) => item.id === entryId)
  if (person && !entry) return <NotFoundPage />

  return (
    <>
      <PageTop
        title="Edit certification"
        heading={entry ? `Edit ${entry.type.name}` : undefined}
        detail={person ? `For ${nameOf(person)}` : undefined}
      />
      <Loaded load={load} messages={STAFF_MESSAGES}>
        {() =>
          entry && (
            <EditCertificationForm staffId={id} entry={entry} backTo={backTo} goBack={goBack} />
          )
        }
      </Loaded>
    </>
  )
}

function EditCertificationForm({
  staffId,
  entry,
  backTo,
  goBack,
}: FormProps & { entry: Certification }) {
  const { call } = useSession()
  const form = useRecordForm({
    initial: { issuedOn: entry.issuedOn ?? '', expiresOn: entry.expiresOn ?? '' },
    send: (draft) => call(changeOfStaffMember(staffId, 'certifications', entry.id, draft)),
    onSaved: goBack,
  })

  return (
    <>
      <RecordForm form={form} cancelTo={backTo}>
        <p>To record a renewal, add a new certification instead of changing these dates.</p>
        <TextField form={form} name="issuedOn" type="date" label="Effective date" />
        <TextField form={form} name="expiresOn" type="date" label="Expiry date" />
      </RecordForm>
      <ConfirmAction
        label="Remove this certification"
        question="Remove this certification?"
        consequence="Do this only for one entered by mistake."
        confirmLabel="Remove"
        workingLabel="Removing…"
        destructive
        request={() => changeOfStaffMember(staffId, 'certifications', entry.id, { voided: true })}
        onDone={() => {
          goBack()
          return 'leaving'
        }}
      />
    </>
  )
}
