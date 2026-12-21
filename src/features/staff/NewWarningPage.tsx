import { describeFile, listDocumentTypes } from '@/api/documents'
import type { StaffWarningKind } from '@/api/planned'
import { addWarning } from '@/api/staff'
import { Loaded } from '@/components/CardSection'
import { PageTop } from '@/components/PageTop'
import { ChipsField, FileField, RecordForm, TextField } from '@/components/RecordForm'
import { useStaffMember } from '@/features/staff/useStaffMember'
import { STAFF_MESSAGES, WARNING_KINDS } from '@/features/staff/words'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { today } from '@/lib/days'
import { FILE_HINT, type ChosenFile } from '@/lib/files'
import { nameOf } from '@/lib/people'

export function NewWarningPage() {
  const { id, load: staff, person, backTo, goBack } = useStaffMember()
  const load = together(staff, useLoad(listDocumentTypes()))

  return (
    <>
      <PageTop title="Add warning" detail={person ? nameOf(person) : undefined} />
      <Loaded load={load} messages={STAFF_MESSAGES}>
        {([, types]) => (
          <WarningForm
            staffId={id}
            documentTypeId={types.find((type) => type.accessClass === 'staff_private')?.id ?? ''}
            backTo={backTo}
            goBack={goBack}
          />
        )}
      </Loaded>
    </>
  )
}

interface WarningFormProps {
  staffId: string
  /** The one type whose files only administrators open. */
  documentTypeId: string
  backTo: string
  goBack: () => void
}

function WarningForm({ staffId, documentTypeId, backTo, goBack }: WarningFormProps) {
  const { call } = useSession()
  const form = useRecordForm({
    initial: { kind: 'verbal_warning', givenOn: today(), document: null as ChosenFile | null },
    check: (draft) => missing(draft, { givenOn: 'Enter a date.' }),
    send: ({ kind, givenOn, document }) =>
      call(
        addWarning(staffId, {
          kind: kind as StaffWarningKind,
          givenOn,
          document: document && describeFile(document, documentTypeId, givenOn),
        }),
      ),
    onSaved: goBack,
  })

  return (
    <RecordForm form={form} cancelTo={backTo}>
      <p>Only administrators see this. What happened stays in the signed letter.</p>
      <ChipsField form={form} name="kind" label="Kind" options={WARNING_KINDS} />
      <TextField form={form} name="givenOn" type="date" label="Date" />
      <FileField form={form} name="document" label="Signed letter (optional)" hint={FILE_HINT} />
    </RecordForm>
  )
}
