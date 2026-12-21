import {
  addToStaffMember,
  changeOfStaffMember,
  type Education,
  type EducationLevel,
} from '@/api/staff'
import { Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { NotFoundPage } from '@/components/NotFoundPage'
import { PageTop } from '@/components/PageTop'
import { RecordForm, SelectField, TextField } from '@/components/RecordForm'
import { useStaffMember } from '@/features/staff/useStaffMember'
import { EDUCATION_LEVELS, STAFF_MESSAGES } from '@/features/staff/words'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { nameOf } from '@/lib/people'

export function NewEducationPage() {
  const { id, load, person, backTo, goBack } = useStaffMember()

  return (
    <>
      <PageTop title="Add education" detail={person ? `For ${nameOf(person)}` : undefined} />
      <Loaded load={load} messages={STAFF_MESSAGES}>
        {() => <EducationForm staffId={id} backTo={backTo} goBack={goBack} />}
      </Loaded>
    </>
  )
}

export function EditEducationPage() {
  const { id, entryId, load, person, backTo, goBack } = useStaffMember()
  const entry = person?.education.find((item) => item.id === entryId)
  if (person && !entry) return <NotFoundPage />

  return (
    <>
      <PageTop title="Edit education" detail={person ? `For ${nameOf(person)}` : undefined} />
      <Loaded load={load} messages={STAFF_MESSAGES}>
        {() => (
          <>
            <EducationForm staffId={id} entry={entry} backTo={backTo} goBack={goBack} />
            <ConfirmAction
              label="Remove this entry"
              question="Remove this entry?"
              consequence="Do this only for one entered by mistake."
              confirmLabel="Remove"
              workingLabel="Removing…"
              destructive
              request={() => changeOfStaffMember(id, 'education', entryId, { voided: true })}
              onDone={() => {
                goBack()
                return 'leaving'
              }}
            />
          </>
        )}
      </Loaded>
    </>
  )
}

interface EducationFormProps {
  staffId: string
  /** The entry to edit. Without it, the form adds one. */
  entry?: Education
  backTo: string
  goBack: () => void
}

function EducationForm({ staffId, entry, backTo, goBack }: EducationFormProps) {
  const { call } = useSession()
  const form = useRecordForm({
    initial: { level: (entry?.level ?? '') as string, institution: entry?.institution ?? '' },
    check: (draft) => missing(draft, { level: 'Choose a level.' }),
    send: ({ level, institution }) => {
      const values = { level: level as EducationLevel, institution }

      return call(
        entry
          ? changeOfStaffMember(staffId, 'education', entry.id, values)
          : addToStaffMember(staffId, 'education', values),
      )
    },
    onSaved: goBack,
  })

  return (
    <RecordForm form={form} cancelTo={backTo}>
      <SelectField
        form={form}
        name="level"
        label="Level"
        placeholder="Choose one"
        options={EDUCATION_LEVELS}
      />
      <TextField form={form} name="institution" label="School or institution (optional)" />
    </RecordForm>
  )
}
