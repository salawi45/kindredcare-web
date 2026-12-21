import type { FinalNote } from '@/api/planned'
import { getFinalNote, saveFinalNote } from '@/api/staff'
import { Loaded } from '@/components/CardSection'
import { PageTop } from '@/components/PageTop'
import { RecordForm, TextAreaField } from '@/components/RecordForm'
import { useStaffMember } from '@/features/staff/useStaffMember'
import { STAFF_MESSAGES } from '@/features/staff/words'
import { together, useLoad } from '@/hooks/useLoad'
import { useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { nameOf } from '@/lib/people'

export function FinalNotePage() {
  const { id, load: staff, person, backTo, goBack } = useStaffMember()
  const load = together(staff, useLoad(getFinalNote(id)))

  return (
    <>
      <PageTop title="Final note" detail={person ? nameOf(person) : undefined} />
      <Loaded load={load} messages={STAFF_MESSAGES}>
        {([{ separationDate }, note]) =>
          separationDate === null ? (
            <p>A final note is written when someone leaves.</p>
          ) : (
            <FinalNoteForm staffId={id} note={note} backTo={backTo} goBack={goBack} />
          )
        }
      </Loaded>
    </>
  )
}

interface FinalNoteFormProps {
  staffId: string
  note: FinalNote
  backTo: string
  goBack: () => void
}

function FinalNoteForm({ staffId, note, backTo, goBack }: FinalNoteFormProps) {
  const { call } = useSession()
  const form = useRecordForm({
    initial: { body: note.body ?? '' },
    send: ({ body }) => call(saveFinalNote(staffId, body)),
    onSaved: goBack,
  })

  return (
    <RecordForm form={form} cancelTo={backTo}>
      <TextAreaField
        form={form}
        name="body"
        label="Final note"
        hint="Only administrators see it."
        rows={6}
      />
    </RecordForm>
  )
}
